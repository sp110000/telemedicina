"use server";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { leer, volver } from "@/lib/acciones";
import { ArchivoInvalido, guardarArchivo } from "@/lib/archivos";
import { auditar } from "@/lib/auditoria";
import { cifrar } from "@/lib/cifrado";
import { HORAS_PARA_PAGAR } from "@/lib/config";
import { DemasiadosIntentos, limitar } from "@/lib/limite";
import { cambiarPago, ErrorPago, procesarTransaccion } from "@/lib/pagos";
import { celular, ErrorReserva, revocarConsentimiento } from "@/lib/reservas";
import { salaDisponible } from "@/lib/acceso-sala";
import { servidoresIce } from "@/lib/sala";
import { citaDePaciente, exigirPaciente } from "@/lib/sesion-paciente";
import { checksumEvento, modoPago, urlCheckout, verificarEvento, wompiActivo } from "@/lib/wompi";

async function propia(id: string) {
  const s = await exigirPaciente(), c = await citaDePaciente(s, id);
  if (!c) redirect("/mi");
  return { s, c, ruta: `/mi/citas/${c.id}`, actor: { tipo: "paciente" as const, id: s.pacienteId } };
}
export async function subirComprobante(id: string, f: FormData) {
  const { s, c, ruta, actor } = await propia(id), a = f.get("comprobante");
  if (!(a instanceof File) || !a.size) volver(ruta, { error: "Elige el archivo del comprobante." });
  if (c.estado !== "pendiente_pago") volver(ruta, { error: "Esta cita ya no espera un pago." });
  try {
    await limitar("comprobante", s.pacienteId, 10, 60);
    await db.transaction(async (tx) => { await cambiarPago(tx, { citaId: c.id }, "en_revision", actor, { comprobanteArchivoId: await guardarArchivo(a, "comprobante", tx) }); });
  } catch (e) { if (e instanceof ArchivoInvalido || e instanceof ErrorPago || e instanceof DemasiadosIntentos) volver(ruta, { error: e.message }); throw e; }
  volver(ruta, { ok: "Recibimos tu comprobante. Te avisaremos cuando lo revisemos." });
}
export async function revocar(id: string) {
  const { c, ruta, actor } = await propia(id);
  let cancela = false;
  try { cancela = await revocarConsentimiento(c.id, actor); } catch (e) { if (e instanceof ErrorReserva) volver(ruta, { error: e.message }); throw e; }
  volver(ruta, { ok: cancela ? "Revocaste el consentimiento y la cita se canceló." : "Quedó registrada la revocación." });
}
const esquemaIngreso = z.object({ direccion: z.string().trim().min(5, "Escribe la dirección donde estás ahora.").max(160), ciudad: z.string().trim().min(2, "Escribe la ciudad.").max(80),
  contactoNombre: z.string().trim().min(3, "Escribe el nombre del contacto de emergencia.").max(100), contactoCelular: celular, urgencia: z.literal("si", { error: "Confirma el aviso de urgencias." }) });
export async function ingresar(id: string, f: FormData) {
  const { c, ruta, actor } = await propia(id), d = leer(esquemaIngreso, f, `${ruta}/preparar`);
  if (!(await salaDisponible(c))) volver(ruta, { error: "La sala todavía no está abierta." });
  await db.update(schema.cita).set({ ingresoEn: new Date(), ubicacionCif: cifrar(`${d.direccion}, ${d.ciudad}`, `cita:${c.id}:ubicacion`), emergenciaCif: cifrar(`${d.contactoNombre} · ${d.contactoCelular}`, `cita:${c.id}:emergencia`) }).where(eq(schema.cita.id, c.id));
  await auditar(actor, "sala.ingresar", "cita", c.id);
  redirect(`${ruta}/sala`);
}
/** Credenciales TURN cortas para la prueba de conexión. */
export async function iceDePrueba(id: string) {
  const { c, s } = await propia(id);
  if (!(await salaDisponible(c))) return [];
  try { await limitar("ice", s.pacienteId, 20, 10); } catch { return []; }
  return servidoresIce(`${c.id.slice(0, 8)}-prueba`);
}
export async function pagarEnLinea(id: string) {
  const { c, ruta } = await propia(id);
  if (!wompiActivo() || c.estado !== "pendiente_pago") redirect(ruta);
  const [x] = await db.select({ p: schema.pago, correo: schema.paciente.correo }).from(schema.pago).innerJoin(schema.cita, eq(schema.cita.id, schema.pago.citaId)).innerJoin(schema.paciente, eq(schema.paciente.id, schema.cita.pacienteId)).where(eq(schema.pago.citaId, c.id));
  await db.update(schema.pago).set({ venceEn: new Date(Math.min(Date.now() + HORAS_PARA_PAGAR * 3_600_000, c.inicio.getTime())) }).where(eq(schema.pago.id, x.p.id));
  redirect(urlCheckout({ referencia: x.p.referencia, montoCentavos: x.p.montoCop * 100, urlRetorno: `${process.env.BETTER_AUTH_URL}${ruta}`, correo: x.correo }));
}
/** Pasarela simulada: arma un aviso firmado y lo pasa por la misma verificación que uno real. */
export async function simularPago(id: string, f: FormData) {
  const { c, ruta } = await propia(id);
  if (!wompiActivo() || modoPago() !== "simulado") redirect(ruta);
  const p = (await db.query.pago.findFirst({ where: eq(schema.pago.citaId, c.id) }))!;
  const e = { event: "transaction.updated", data: { transaction: { id: `SIM-${crypto.randomUUID()}`, status: (f.get("r") === "si" ? "APPROVED" : "DECLINED") as "APPROVED" | "DECLINED", reference: p.referencia, amount_in_cents: p.montoCop * 100, currency: "COP" } }, signature: { properties: ["transaction.id", "transaction.status", "transaction.amount_in_cents"], checksum: "" }, timestamp: Math.floor(Date.now() / 1000) };
  e.signature.checksum = checksumEvento(e);
  await procesarTransaccion(verificarEvento(e)!);
  redirect(ruta);
}
