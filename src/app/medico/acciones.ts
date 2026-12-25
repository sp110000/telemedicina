"use server";
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { objeto, leer, volver } from "@/lib/acciones";
import { ArchivoInvalido, guardarArchivo } from "@/lib/archivos";
import { auditar } from "@/lib/auditoria";
import { cifrar } from "@/lib/cifrado";
import { intentarCorreo } from "@/lib/correo";
import { fechaHora } from "@/lib/fechas";
import { bloquear, datosPaciente, ErrorReserva, reprogramar } from "@/lib/reservas";
import { admitir as abrirSala, cerrarSala, enEspera } from "@/lib/sala";
import { salaDisponible } from "@/lib/acceso-sala";
import { exigirMedico } from "@/lib/sesion";

async function mia(id: string) {
  const x = await exigirMedico();
  const [f] = await db.select({ c: schema.cita, p: schema.paciente }).from(schema.cita).innerJoin(schema.paciente, eq(schema.paciente.id, schema.cita.pacienteId)).where(and(eq(schema.cita.id, id), eq(schema.cita.medicoId, x.m.id)));
  if (!f) redirect("/medico");
  return { ...x, ...f, ruta: `/medico/citas/${id}` };
}
export async function admitir(id: string) {
  const { c, actor, ruta } = await mia(id);
  if (!(await salaDisponible(c)) || (!c.admitidoEn && !enEspera(id))) return;
  await db.update(schema.cita).set({ estado: "en_curso", admitidoEn: c.admitidoEn ?? new Date() }).where(and(eq(schema.cita.id, id), inArray(schema.cita.estado, ["confirmada", "en_curso"])));
  await auditar(actor, "sala.admitir", "cita", id);
  abrirSala(id);
  revalidatePath(ruta);
}
export async function verCelular(id: string) {
  const { p, actor } = await mia(id);
  await auditar(actor, "paciente.ver_celular", "cita", id);
  return datosPaciente(p).celular;
}
export async function verificarIdentidad(id: string) {
  const { c, actor, ruta } = await mia(id);
  if (!c.identidadVerificadaEn) { await db.update(schema.cita).set({ identidadVerificadaEn: new Date() }).where(eq(schema.cita.id, id)); await auditar(actor, "paciente.identificar", "cita", id); }
  volver(ruta, { ok: "Identidad verificada." });
}
export async function guardarNotas(id: string, texto: string) {
  const { c } = await mia(id);
  if (typeof texto !== "string" || texto.length > 20_000 || (c.cerradaEn && c.cerradaEn.getTime() < Date.now() - 86_400_000)) return false;
  await db.update(schema.cita).set({ notasCif: texto ? cifrar(texto, `cita:${id}:notas`) : null }).where(eq(schema.cita.id, id));
  return true;
}
export async function entregar(id: string, f: FormData) {
  const { c, p, actor, ruta } = await mia(id), a = f.get("archivo"), titulo = String(f.get("titulo") ?? "").trim().slice(0, 120);
  if (!c.admitidoEn) volver(ruta, { error: "Solo se entregan documentos de una consulta que ya empezó." });
  if (!(a instanceof File) || !a.size || titulo.length < 3) volver(ruta, { error: "Escribe el nombre del documento y elige el PDF." });
  const docId = randomUUID();
  try {
    await db.transaction(async (tx) => {
      const archivoId = await guardarArchivo(a, "documento", tx);
      await tx.insert(schema.documento).values({ id: docId, citaId: id, archivoId, tituloCif: cifrar(titulo, `documento:${docId}:titulo`) });
      await auditar(actor, "documento.entregar", "cita", id, { documento: docId }, tx);
    });
  } catch (e) { if (e instanceof ArchivoInvalido) volver(ruta, { error: e.message }); throw e; }
  const va = await intentarCorreo({ para: p.correo, asunto: "Tienes un documento nuevo", texto: `El médico entregó un documento de tu consulta. Entra para descargarlo:\n${process.env.BETTER_AUTH_URL}/acceder` });
  volver(ruta, { ok: va ? "Documento entregado. Avisamos al paciente por correo." : "Documento entregado, pero no se pudo enviar el correo." });
}
export async function cerrar(id: string) {
  const { c, actor, ruta } = await mia(id);
  if (c.estado !== "en_curso") volver(ruta, { error: "Esta consulta no está en curso." });
  await db.update(schema.cita).set({ estado: "cerrada", cerradaEn: new Date() }).where(eq(schema.cita.id, id));
  await auditar(actor, "cita.cerrar", "cita", id);
  cerrarSala(id, "cerrada");
  volver(ruta, { ok: "Consulta cerrada. Ya puedes entregar los documentos que falten." });
}
export async function cambiarHora(id: string, f: FormData) {
  const { m, p, actor, ruta } = await mia(id), i = z.iso.datetime().safeParse(f.get("inicio"));
  if (!i.success) volver(ruta, { error: "Elige el nuevo horario." });
  try { await reprogramar(m, id, new Date(i.data), actor); } catch (e) { if (e instanceof ErrorReserva) volver(ruta, { error: e.message }); throw e; }
  await intentarCorreo({ para: p.correo, asunto: "Tu cita cambió de horario", texto: `Tu cita ahora es el ${fechaHora(new Date(i.data))} (hora de Colombia). No tienes que pagar de nuevo.\n\nPara verla: ${process.env.BETTER_AUTH_URL}/acceder` });
  volver(ruta, { ok: "Cita reprogramada sin otro cobro." });
}
// --- Agenda ---
const entero = (a: number, b: number, n: string) => z.coerce.number({ error: `Revisa ${n}.` }).int(`Revisa ${n}.`).min(a, `${n}: mínimo ${a}.`).max(b, `${n}: máximo ${b}.`);
const reglas = z.object({ duracionMin: entero(10, 180, "Duración"), entreCitasMin: entero(0, 120, "Tiempo entre citas"), maximoDiario: entero(1, 60, "Máximo por día"), anticipacionHoras: entero(0, 168, "Anticipación"), ventanaDias: entero(1, 90, "Días visibles") });
export async function guardarReglas(f: FormData) {
  const { m, actor } = await exigirMedico(), d = leer(reglas, f, "/medico/agenda");
  await db.update(schema.medico).set(d).where(eq(schema.medico.id, m.id));
  await auditar(actor, "agenda.reglas", "medico", m.id, d);
  volver("/medico/agenda", { ok: "Reglas guardadas." });
}
const minutos = z.string().regex(/^\d{2}:\d{2}$/, "Escribe la hora.").transform((v) => Number(v.slice(0, 2)) * 60 + Number(v.slice(3)));
export async function agregarFranja(f: FormData) {
  const { m, actor } = await exigirMedico(), d = leer(z.object({ dia: entero(0, 6, "Día"), desde: minutos, hasta: minutos }), f, "/medico/agenda");
  if (d.desde >= d.hasta) volver("/medico/agenda", { error: "La hora final debe ser después de la inicial." });
  const cruza = (await db.query.horario.findMany({ where: and(eq(schema.horario.medicoId, m.id), eq(schema.horario.dia, d.dia)) })).some((h) => h.desdeMin < d.hasta && d.desde < h.hastaMin);
  if (cruza) volver("/medico/agenda", { error: "Se cruza con otra franja de ese día." });
  await db.insert(schema.horario).values({ id: randomUUID(), medicoId: m.id, dia: d.dia, desdeMin: d.desde, hastaMin: d.hasta });
  await auditar(actor, "agenda.franja", "medico", m.id, { agrega: true, ...d });
  volver("/medico/agenda", { ok: "Franja agregada." });
}
export async function quitarFranja(id: string) {
  const { m, actor } = await exigirMedico();
  await db.delete(schema.horario).where(and(eq(schema.horario.id, id), eq(schema.horario.medicoId, m.id)));
  await auditar(actor, "agenda.franja", "medico", m.id, { agrega: false });
  volver("/medico/agenda", { ok: "Franja eliminada. Las citas ya reservadas se mantienen." });
}
export async function agregarBloqueo(f: FormData) {
  const { m, actor } = await exigirMedico(), d = leer(z.object({ desde: z.iso.date("Elige las fechas."), hasta: z.iso.date("Elige las fechas."), motivo: z.string().trim().max(80).default("") }), f, "/medico/agenda");
  if (d.desde > d.hasta) volver("/medico/agenda", { error: "La fecha final debe ser igual o posterior a la inicial." });
  try { await bloquear(m, d.desde, d.hasta, d.motivo); } catch (e) { if (e instanceof ErrorReserva) volver("/medico/agenda", { error: e.message }); throw e; }
  await auditar(actor, "agenda.bloquear", "medico", m.id, { desde: d.desde, hasta: d.hasta });
  volver("/medico/agenda", { ok: "Fechas bloqueadas." });
}
export async function quitarBloqueo(id: string) {
  const { m, actor } = await exigirMedico();
  await db.delete(schema.bloqueo).where(and(eq(schema.bloqueo.id, id), eq(schema.bloqueo.medicoId, m.id)));
  await auditar(actor, "agenda.desbloquear", "medico", m.id);
  volver("/medico/agenda", { ok: "Fechas liberadas." });
}
// --- Perfil ---
const corto = (n: number) => z.string().trim().max(n);
const precio = z.string().trim().transform((v) => (v === "" ? null : Number(v.replace(/[.\s$]/g, "")))).refine((v) => v === null || (Number.isInteger(v) && v >= 0 && v <= 10_000_000), "Revisa el precio: pesos sin decimales.");
export async function guardarPerfil(f: FormData) {
  const { m, actor } = await exigirMedico(), foto = f.get("foto"); f.delete("foto");
  const d = leer(z.object({ nombre: corto(120).min(3, "Escribe el nombre."), titulo: corto(120), registro: corto(60), idiomas: corto(120), biografia: corto(1500), precioCop: precio, precioControlCop: precio, activo: z.string().optional() }), f, "/medico/perfil");
  let fotoArchivoId = m.fotoArchivoId;
  try { if (foto instanceof File && foto.size) fotoArchivoId = await guardarArchivo(foto, "foto"); } catch (e) { if (e instanceof ArchivoInvalido) volver("/medico/perfil", { error: e.message }); throw e; }
  await db.update(schema.medico).set({ ...d, activo: d.activo === "si", fotoArchivoId }).where(eq(schema.medico.id, m.id));
  await auditar(actor, "perfil.guardar", "medico", m.id, { precioCop: d.precioCop, precioControlCop: d.precioControlCop });
  volver("/medico/perfil", { ok: "Perfil guardado." });
}
export async function publicarConsentimiento(f: FormData) {
  const { actor } = await exigirMedico(), ruta = "/medico/consentimiento";
  const r = z.object({ version: z.string().trim().regex(/^[\w.-]{1,30}$/, "La versión usa letras, números, puntos y guiones."), texto: z.string().trim().min(200, "El consentimiento es muy corto."), textoDatos: z.string().trim().min(100, "La autorización de datos es muy corta."), aprobado: z.string().optional() }).safeParse(objeto(f));
  if (!r.success) volver(ruta, { error: r.error.issues[0].message });
  const d = r.data;
  if (d.aprobado === "si" && /BORRADOR|\[Completar/i.test(d.texto + d.textoDatos)) volver(ruta, { error: "El texto todavía dice «BORRADOR» o tiene partes por completar." });
  const nuevo = await db.transaction(async (tx) => {
    if (await tx.query.consentimientoVersion.findFirst({ where: eq(schema.consentimientoVersion.version, d.version) })) return false;
    await tx.update(schema.consentimientoVersion).set({ vigente: false }).where(eq(schema.consentimientoVersion.vigente, true));
    await tx.insert(schema.consentimientoVersion).values({ version: d.version, texto: d.texto.replace(/\r/g, ""), textoDatos: d.textoDatos.replace(/\r/g, ""), borrador: d.aprobado !== "si", vigente: true });
    await auditar(actor, "consentimiento.publicar", "consentimiento_version", d.version, { borrador: d.aprobado !== "si" }, tx);
    return true;
  });
  volver(ruta, nuevo ? { ok: "Versión publicada." } : { error: "Esa versión ya existe. Usa otro nombre: las anteriores no se cambian." });
}
