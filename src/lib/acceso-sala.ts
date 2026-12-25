import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { personal } from "./sesion";
import { buscarSesion, citaDePaciente, COOKIE } from "./sesion-paciente";
import { MIN_ANTES, MIN_DESPUES } from "./config";
import type { RolSala } from "./sala";

type Cita = typeof schema.cita.$inferSelect;
export const enHorario = (c: Pick<Cita, "inicio" | "fin">, ahora = Date.now()) => ahora >= c.inicio.getTime() - MIN_ANTES * 60_000 && ahora <= c.fin.getTime() + MIN_DESPUES * 60_000;
/** ¿Puede esta cita tener sala ahora? El consentimiento revocado la cierra. */
export async function salaDisponible(c: Cita) {
  if (!["confirmada", "en_curso"].includes(c.estado) || !enHorario(c)) return false;
  const k = await db.query.consentimiento.findFirst({ where: eq(schema.consentimiento.citaId, c.id) });
  return !!k && !k.revocadoEn;
}
/** Quién abre el WebSocket. Se decide solo con las cookies y la base de datos, nunca con lo que diga el navegador. */
export async function autorizarSala(citaId: string, rol: RolSala, h: Headers): Promise<Cita | null> {
  if (!/^[0-9a-f-]{36}$/.test(citaId)) return null;
  let c: Cita | undefined;
  if (rol === "medico") {
    const s = await personal("medico", h);
    if (!s) return null;
    const m = await db.query.medico.findFirst({ where: eq(schema.medico.userId, s.user.id) });
    c = m && (await db.query.cita.findFirst({ where: (t, { and, eq }) => and(eq(t.id, citaId), eq(t.medicoId, m.id)) }));
  } else {
    const token = h.get("cookie")?.split(/;\s*/).find((x) => x.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1);
    const s = await buscarSesion(token);
    c = s ? await citaDePaciente(s, citaId) : undefined;
    if (c && !c.ingresoEn) return null; // falta la comprobación previa
  }
  return c && (await salaDisponible(c)) ? c : null;
}
