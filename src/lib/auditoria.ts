import { db, schema, type Tx } from "@/db";
export type Actor = { tipo: "paciente" | "medico" | "admin" | "sistema" | "pasarela"; id?: string | null };
/** Nunca pongas datos clínicos ni personales en `detalle`. */
export async function auditar(actor: Actor, accion: string, entidad: string, entidadId?: string | null, detalle?: Record<string, unknown>, tx?: Tx) {
  await (tx ?? db).insert(schema.auditoria).values({ actorTipo: actor.tipo, actorId: actor.id ?? null, accion, entidad, entidadId, detalle: detalle ?? null });
}
