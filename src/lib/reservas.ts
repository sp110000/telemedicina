import { randomBytes, randomUUID } from "node:crypto";
import { and, eq, gt, inArray, isNull } from "drizzle-orm";
import { z } from "zod";
import { db, schema, type Tx } from "@/db";
import { auditar, type Actor } from "./auditoria";
import { cifrar, descifrar, huellaSecreta, sha256 } from "./cifrado";
import { candadoAgenda, esChoque, finDe, horariosLibres, type Medico } from "./agenda";
import { atencionReal, HORAS_PARA_PAGAR } from "./config";
import { consentimientoVigente, faltaParaAtencionReal } from "./ajustes";
import { deBogota, diaIso, edad } from "./fechas";
import { cerrarSala } from "./sala";

export class ErrorReserva extends Error {}
export const TIPOS_DOC = { CC: "Cédula de ciudadanía", CE: "Cédula de extranjería", TI: "Tarjeta de identidad", RC: "Registro civil", PA: "Pasaporte", PPT: "Permiso por protección temporal" } as const;
const tipoDoc = z.enum(Object.keys(TIPOS_DOC) as [keyof typeof TIPOS_DOC]);
const doc = z.string().trim().transform((v) => v.replace(/[.\s-]/g, "").toUpperCase()).pipe(z.string().regex(/^[0-9A-Z]{4,16}$/, "Escribe el número de documento sin puntos."));
const nombre = z.string().trim().min(2, "Escribe el nombre completo.").max(80);
export const celular = z.string().trim().transform((v) => v.replace(/[^\d+]/g, "").replace(/^\+?57(?=3\d{9}$)/, "")).pipe(z.string().regex(/^(3\d{9}|\+\d{8,15})$/, "Escribe un celular colombiano de 10 dígitos, o con indicativo si es de otro país."));
const marcado = (m: string) => z.literal("si", { error: m });

export const esquemaReserva = z.object({
  inicio: z.iso.datetime("Elige un horario."),
  tipoDocumento: tipoDoc, documento: doc, nombres: nombre, apellidos: nombre,
  nacimiento: z.iso.date("Escribe la fecha de nacimiento."),
  celular, correo: z.string().trim().toLowerCase().pipe(z.email("Escribe un correo válido.").max(160)),
  motivo: z.string().trim().min(5, "Cuenta en pocas palabras el motivo.").max(500, "Máximo 500 caracteres."),
  versionConsentimiento: z.string().min(1),
  consentimiento: marcado("Debes leer y aceptar el consentimiento."),
  autorizaDatos: marcado("Falta tu autorización para tratar los datos."),
  noUrgencia: marcado("Confirma que no es una urgencia."),
  repNombre: z.string().trim().max(120).optional(), repTipoDocumento: z.string().optional(), repDocumento: z.string().trim().optional(), repParentesco: z.string().trim().max(60).optional(),
  asentimiento: z.string().optional(),
}).superRefine((d, c) => {
  const e = edad(d.nacimiento), falla = (path: string, message: string) => c.addIssue({ code: "custom", path: [path], message });
  if (d.nacimiento > diaIso(new Date()) || e > 120) return falla("nacimiento", "Revisa la fecha de nacimiento.");
  if (e >= 18) return;
  if ((d.repNombre ?? "").length < 5) falla("repNombre", "Escribe el nombre completo del representante.");
  if (!tipoDoc.safeParse(d.repTipoDocumento).success) falla("repTipoDocumento", "Elige el tipo de documento del representante.");
  if (!doc.safeParse(d.repDocumento ?? "").success) falla("repDocumento", "Escribe el documento del representante.");
  if (!["Madre", "Padre", "Tutor legal"].includes(d.repParentesco ?? "")) falla("repParentesco", "Indica quién autoriza.");
  // Art. 7 de la Resolución 1644 de 2026: el asentimiento se pide cuando la edad y la madurez permiten comprender.
  if (d.asentimiento !== "si" && !(d.asentimiento === "no_comprende" && e < 7)) falla("asentimiento", "El menor también debe estar de acuerdo.");
});
export type DatosReserva = z.infer<typeof esquemaReserva>;

const referencia = () => { const abc = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; return "TM-" + [...randomBytes(8)].map((b) => abc[b % 32]).join(""); };

export type ParaReservar = { medico: Medico; datos: DatosReserva; /** Control: ya se sabe quién es. */ origen?: { citaId: string; pacienteId: string } };

/** Crea la cita, el pago y el consentimiento en una sola transacción. */
export async function reservar({ medico: m, datos: d, origen }: ParaReservar) {
  if (atencionReal() && (await faltaParaAtencionReal(m)).length) throw new ErrorReserva("La agenda todavía no está abierta.");
  const texto = await consentimientoVigente();
  if (!texto || texto.version !== d.versionConsentimiento) throw new ErrorReserva("El consentimiento cambió. Vuelve a leerlo y acéptalo.");
  const precio = origen ? (m.precioControlCop ?? m.precioCop) : m.precioCop;
  if (precio == null) throw new ErrorReserva("La agenda todavía no está abierta.");
  const huella = sha256(`${texto.texto}\n---\n${texto.textoDatos}`), inicio = new Date(d.inicio), citaId = randomUUID(), menor = edad(d.nacimiento) < 18;
  try {
    return await db.transaction(async (tx) => {
      await candadoAgenda(tx, m.id);
      if (!(await horariosLibres(m, tx)).some((h) => h.getTime() === inicio.getTime())) throw new ErrorReserva("Ese horario ya no está libre. Elige otro.");
      const pacienteId = origen?.pacienteId ?? (await fichaDe(d, tx));
      const gratis = precio === 0, venceEn = new Date(Math.min(Date.now() + HORAS_PARA_PAGAR * 3_600_000, inicio.getTime()));
      const docRep = doc_(d.repDocumento);
      await tx.insert(schema.cita).values({ id: citaId, medicoId: m.id, pacienteId, estado: gratis ? "confirmada" : "pendiente_pago", ...finDe(m, inicio),
        motivoCif: cifrar(d.motivo, `cita:${citaId}:motivo`), citaOrigenId: origen?.citaId ?? null,
        representante: menor ? { nombre: d.repNombre!, tipoDocumento: d.repTipoDocumento!, documentoCif: cifrar(docRep, `cita:${citaId}:representante`), parentesco: d.repParentesco! } : null });
      await tx.insert(schema.pago).values({ id: randomUUID(), citaId, referencia: referencia(), montoCop: precio, venceEn, estado: gratis ? "aprobado" : "pendiente", metodo: gratis ? "sin_cobro" : "transferencia" });
      await tx.insert(schema.consentimiento).values({ citaId, version: texto.version, texto: texto.texto, textoDatos: texto.textoDatos, huella, aceptadoPor: menor ? "representante" : "paciente", asentimiento: menor ? d.asentimiento! : "no_aplica" });
      const actor: Actor = { tipo: "paciente", id: pacienteId };
      await auditar(actor, "cita.reservar", "cita", citaId, { control: !!origen }, tx);
      await auditar(actor, "consentimiento.aceptar", "cita", citaId, { version: texto.version, huella }, tx);
      return { citaId, pacienteId, confirmada: gratis };
    });
  } catch (e) {
    if (esChoque(e)) throw new ErrorReserva("Alguien acaba de tomar ese horario. Elige otro.");
    throw e;
  }
}
const doc_ = (v?: string) => { const r = doc.safeParse(v ?? ""); return r.success ? r.data : ""; };

async function fichaDe(d: DatosReserva, tx: Tx) {
  const documentoHash = huellaSecreta("documento", `${d.tipoDocumento}:${d.documento}`), id = randomUUID();
  const [nueva] = await tx.insert(schema.paciente).values({ id, correo: d.correo, documentoHash, tipoDocumento: d.tipoDocumento, documentoCif: cifrar(d.documento, `paciente:${id}:documento`),
    nombres: d.nombres, apellidos: d.apellidos, nacimiento: d.nacimiento, celularCif: cifrar(d.celular, `paciente:${id}:celular`) })
    .onConflictDoNothing({ target: [schema.paciente.documentoHash, schema.paciente.correo] }).returning();
  if (nueva) return nueva.id;
  const p = (await tx.query.paciente.findFirst({ where: and(eq(schema.paciente.documentoHash, documentoHash), eq(schema.paciente.correo, d.correo)) }))!;
  // Quien reserva no ha probado que el correo sea suyo: no se cambian el nombre ni el celular ya guardados.
  if (p.nacimiento !== d.nacimiento) throw new ErrorReserva("Los datos no coinciden con los registrados. Entra con tu correo en «Mis citas» para reservar.");
  return p.id;
}

export const datosPaciente = (p: typeof schema.paciente.$inferSelect) => ({
  id: p.id, nombre: `${p.nombres} ${p.apellidos}`, nombres: p.nombres, apellidos: p.apellidos, correo: p.correo, nacimiento: p.nacimiento, edad: edad(p.nacimiento),
  tipoDocumento: p.tipoDocumento, documento: descifrar(p.documentoCif, `paciente:${p.id}:documento`), celular: descifrar(p.celularCif, `paciente:${p.id}:celular`),
});

/** El médico cambia la hora sin otro cobro: el pago y el consentimiento siguen siendo los mismos. */
export async function reprogramar(m: Medico, citaId: string, inicio: Date, actor: Actor) {
  try {
    await db.transaction(async (tx) => {
      await candadoAgenda(tx, m.id);
      const [c] = await tx.select().from(schema.cita).where(and(eq(schema.cita.id, citaId), eq(schema.cita.medicoId, m.id))).for("update");
      if (!c || !["confirmada", "en_curso", "no_asistio"].includes(c.estado)) throw new ErrorReserva("Esta cita no se puede reprogramar.");
      if (!(await horariosLibres({ ...m, anticipacionHoras: 0 }, tx, citaId)).some((h) => h.getTime() === inicio.getTime())) throw new ErrorReserva("Ese horario ya no está libre.");
      await tx.update(schema.cita).set({ ...finDe(m, inicio), estado: "confirmada", admitidoEn: null, ingresoEn: null, identidadVerificadaEn: null, ubicacionCif: null, reprogramaciones: c.reprogramaciones + 1 }).where(eq(schema.cita.id, citaId));
      await auditar(actor, "cita.reprogramar", "cita", citaId, { antes: c.inicio.toISOString(), ahora: inicio.toISOString() }, tx);
    });
  } catch (e) { if (esChoque(e)) throw new ErrorReserva("Ese horario ya no está libre."); throw e; }
  cerrarSala(citaId, "reprogramada");
}

/** Vacaciones: no se pueden poner encima de citas activas. */
export async function bloquear(m: Medico, desde: string, hasta: string, motivo: string) {
  const a = deBogota(desde), b = deBogota(hasta, 1440);
  return db.transaction(async (tx) => {
    await candadoAgenda(tx, m.id);
    const c = await tx.query.cita.findFirst({ where: (t, { and, eq, inArray, lt, gt }) => and(eq(t.medicoId, m.id), inArray(t.estado, ["pendiente_pago", "confirmada", "en_curso"]), lt(t.inicio, b), gt(t.ocupadoHasta, a)) });
    if (c) throw new ErrorReserva("Hay citas en esas fechas. Reprográmalas primero.");
    await tx.insert(schema.bloqueo).values({ id: randomUUID(), medicoId: m.id, desde: a, hasta: b, motivo });
  });
}

/** Revocar antes o durante la consulta la cancela. Si ya se pagó, el dinero queda por devolver. Después de cerrar, solo se registra. */
export async function revocarConsentimiento(citaId: string, actor: Actor) {
  const cancela = await db.transaction(async (tx) => {
    const [c] = await tx.select().from(schema.cita).where(eq(schema.cita.id, citaId)).for("update");
    const [k] = await tx.update(schema.consentimiento).set({ revocadoEn: new Date() }).where(and(eq(schema.consentimiento.citaId, citaId), isNull(schema.consentimiento.revocadoEn))).returning();
    if (!k) throw new ErrorReserva("Ya estaba revocado.");
    const activa = ["pendiente_pago", "confirmada", "en_curso"].includes(c.estado);
    if (activa) {
      await tx.update(schema.cita).set({ estado: "cancelada" }).where(eq(schema.cita.id, citaId));
      // Un comprobante en revisión lo resuelve el administrador: si el dinero llegó, quedará por devolver.
      await tx.update(schema.pago).set({ estado: "vencido", actualizadoEn: new Date() }).where(and(eq(schema.pago.citaId, citaId), inArray(schema.pago.estado, ["pendiente", "rechazado"])));
      await tx.update(schema.pago).set({ porDevolver: true }).where(and(eq(schema.pago.citaId, citaId), eq(schema.pago.estado, "aprobado"), gt(schema.pago.montoCop, 0)));
    }
    await auditar(actor, "consentimiento.revocar", "cita", citaId, { cancelaCita: activa }, tx);
    return activa;
  });
  if (cancela) cerrarSala(citaId, "cancelada");
  return cancela;
}
