import { and, eq, gt, gte, inArray, lt, ne, sql } from "drizzle-orm";
import { db, schema, type Tx } from "@/db";
import { huecos } from "./huecos";
import { diaIso, sumarDias, deBogota } from "./fechas";

const { cita, bloqueo, horario } = schema;
export type Medico = typeof schema.medico.$inferSelect;
/** Estados que ocupan la agenda (los mismos de la restricción cita_sin_choque). */
export const OCUPAN = ["pendiente_pago", "confirmada", "en_curso", "cerrada"];

export async function horariosLibres(m: Medico, tx?: Tx, exceptoCita?: string) {
  const c = tx ?? db, ahora = new Date(), desde = deBogota(diaIso(ahora)), hasta = deBogota(sumarDias(diaIso(ahora), m.ventanaDias + 1));
  // En serie: dentro de una transacción solo hay una conexión.
  const h = await c.select().from(horario).where(eq(horario.medicoId, m.id));
  const b = await c.select({ inicio: bloqueo.desde, hasta: bloqueo.hasta }).from(bloqueo).where(and(eq(bloqueo.medicoId, m.id), gt(bloqueo.hasta, ahora)));
  const o = await c.select({ inicio: cita.inicio, hasta: cita.ocupadoHasta }).from(cita)
    .where(and(eq(cita.medicoId, m.id), inArray(cita.estado, OCUPAN), gte(cita.inicio, desde), lt(cita.inicio, hasta), exceptoCita ? ne(cita.id, exceptoCita) : undefined));
  return huecos({ reglas: m, horario: h, bloqueos: b, ocupados: o, ahora });
}
/** Serializa los cambios de agenda de un médico: el máximo diario y las vacaciones se revisan sin carreras. */
export const candadoAgenda = (tx: Tx, medicoId: string) => tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${medicoId}, 7))`);
export const finDe = (m: Medico, inicio: Date) => ({ inicio, fin: new Date(inicio.getTime() + m.duracionMin * 60_000), ocupadoHasta: new Date(inicio.getTime() + (m.duracionMin + m.entreCitasMin) * 60_000) });
export const medicoActivo = (slug?: string) => db.query.medico.findFirst({ where: and(eq(schema.medico.activo, true), slug ? eq(schema.medico.slug, slug) : undefined) });
/** 23P01: exclusion_violation. */
export function esChoque(e: unknown): boolean {
  const x = e as { code?: string; cause?: unknown };
  return x?.code === "23P01" || (!!x?.cause && esChoque(x.cause));
}
