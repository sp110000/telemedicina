import { and, eq, inArray, lt } from "drizzle-orm";
import { db, schema, type Tx } from "@/db";
import { auditar, type Actor } from "./auditoria";
import { cerrarSala } from "./sala";
import { candadoAgenda, esChoque } from "./agenda";
import type { Transaccion } from "./wompi";

const { cita, pago, eventoPasarela } = schema;
export type EstadoPago = "pendiente" | "en_revision" | "aprobado" | "rechazado" | "vencido" | "devuelto";
const PASOS: Record<EstadoPago, EstadoPago[]> = {
  pendiente: ["en_revision", "aprobado", "rechazado", "vencido"],
  en_revision: ["aprobado", "rechazado"],
  rechazado: ["en_revision", "aprobado", "vencido"],
  aprobado: ["devuelto"], vencido: ["aprobado"], devuelto: [],
};
export class ErrorPago extends Error {}
export const ETIQUETA_PAGO: Record<string, string> = { pendiente: "Pendiente", en_revision: "En revisión", aprobado: "Aprobado", rechazado: "Rechazado", vencido: "Vencido", devuelto: "Devuelto" };

/** Único lugar que cambia el estado de un pago. Bloquea la fila, valida el paso, mueve la cita y audita. */
export async function cambiarPago(tx: Tx, donde: { citaId: string } | { referencia: string }, nuevo: EstadoPago, actor: Actor, extra: Partial<typeof pago.$inferInsert> = {}) {
  const filtro = "citaId" in donde ? eq(pago.citaId, donde.citaId) : eq(pago.referencia, donde.referencia);
  const [previo] = await tx.select({ citaId: pago.citaId }).from(pago).where(filtro);
  if (!previo) throw new ErrorPago("El pago no existe.");
  // Siempre en el mismo orden (cita, pago) para no trabarse con otra operación.
  const [c] = await tx.select().from(cita).where(eq(cita.id, previo.citaId)).for("update");
  const [p] = await tx.select().from(pago).where(eq(pago.citaId, c.id)).for("update");
  const de = p.estado as EstadoPago;
  if (!PASOS[de].includes(nuevo)) throw new ErrorPago(`Un pago ${ETIQUETA_PAGO[de].toLowerCase()} no puede pasar a ${ETIQUETA_PAGO[nuevo].toLowerCase()}.`);
  const set: Partial<typeof pago.$inferInsert> = { ...extra, estado: nuevo, actualizadoEn: new Date() };
  if (nuevo === "aprobado") {
    // Pagó tarde: se confirma si el horario sigue libre; si no, queda por devolver.
    if (c.estado === "pendiente_pago" && c.inicio < new Date()) { await tx.update(cita).set({ estado: "vencida" }).where(eq(cita.id, c.id)); set.porDevolver = true; }
    else if (c.estado === "pendiente_pago") await tx.update(cita).set({ estado: "confirmada" }).where(eq(cita.id, c.id));
    else if (c.estado !== "vencida" || c.inicio < new Date() || !(await recuperar(tx, c.id))) set.porDevolver = true;
  }
  if (nuevo === "vencido" && c.estado === "pendiente_pago") await tx.update(cita).set({ estado: "vencida" }).where(eq(cita.id, c.id));
  if (nuevo === "devuelto") {
    if (["confirmada", "en_curso"].includes(c.estado)) { await tx.update(cita).set({ estado: "cancelada" }).where(eq(cita.id, c.id)); cerrarSala(c.id, "cancelada"); }
    set.porDevolver = false;
  }
  await tx.update(pago).set(set).where(eq(pago.id, p.id));
  await auditar(actor, `pago.${nuevo}`, "pago", p.id, { de, a: nuevo, referencia: p.referencia, montoCop: p.montoCop, porDevolver: set.porDevolver ?? p.porDevolver }, tx);
  return { cita: c, porDevolver: !!set.porDevolver };
}
async function recuperar(tx: Tx, id: string) {
  try { await tx.transaction((t) => t.update(cita).set({ estado: "confirmada" }).where(eq(cita.id, id))); return true; }
  catch (e) { if (esChoque(e)) return false; throw e; }
}

const ESTADOS: Partial<Record<Transaccion["status"], EstadoPago>> = { APPROVED: "aprobado", DECLINED: "rechazado", ERROR: "rechazado", VOIDED: "devuelto" };
/** Aviso de la pasarela ya verificado. Idempotente por la huella transacción:estado. */
export async function procesarTransaccion(t: Transaccion): Promise<string> {
  return db.transaction(async (tx) => {
    const huella = `${t.id}:${t.status}`;
    const [ins] = await tx.insert(eventoPasarela).values({ huella, referencia: String(t.reference).slice(0, 60), montoCentavos: Math.trunc(Number(t.amount_in_cents)) || 0, moneda: String(t.currency).slice(0, 5), resultado: "procesando" })
      .onConflictDoNothing().returning();
    if (!ins) return "duplicado";
    const fin = async (r: string) => { await tx.update(eventoPasarela).set({ resultado: r }).where(eq(eventoPasarela.huella, huella)); return r; };
    const [p] = await tx.select().from(pago).where(eq(pago.referencia, String(t.reference)));
    if (!p) return fin("referencia_desconocida");
    const actor: Actor = { tipo: "pasarela", id: t.id };
    if (t.currency !== "COP" || t.amount_in_cents !== p.montoCop * 100) {
      await auditar(actor, "pago.monto_invalido", "pago", p.id, { monto: t.amount_in_cents, moneda: t.currency }, tx);
      return fin("monto_invalido");
    }
    const nuevo = ESTADOS[t.status];
    if (!nuevo) return fin("ignorado");
    try { await tx.transaction((s) => cambiarPago(s, { referencia: p.referencia }, nuevo, actor, { metodo: "wompi" })); }
    catch (e) { if (e instanceof ErrorPago) return fin("ignorado"); throw e; }
    return fin(nuevo);
  });
}

/** Vence lo no pagado y libera el horario. Lo llama el servidor cada minuto y también quien consulta la agenda. */
export async function vencerPagos() {
  const vencidos = await db.select({ citaId: pago.citaId, medicoId: cita.medicoId }).from(pago).innerJoin(cita, eq(cita.id, pago.citaId))
    .where(and(inArray(pago.estado, ["pendiente", "rechazado"]), eq(cita.estado, "pendiente_pago"), lt(pago.venceEn, new Date()))).limit(100);
  for (const v of vencidos) {
    await db.transaction(async (tx) => { await candadoAgenda(tx, v.medicoId); await cambiarPago(tx, v, "vencido", { tipo: "sistema" }); })
      .catch((e) => { if (!(e instanceof ErrorPago)) throw e; });
  }
  return vencidos.length;
}
