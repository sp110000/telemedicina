import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { and, eq, gt, isNull, or } from "drizzle-orm";
import { db, schema } from "@/db";
import { nuevoToken, sha256 } from "./cifrado";
import { segura } from "./config";

export const COOKIE = "tm_paciente";
const HORAS = 12;
export type SesionPaciente = { pacienteId: string; soloCitaId: string | null };

export async function crearEnlace(pacienteId: string, minutos: number) {
  const token = nuevoToken();
  await db.insert(schema.enlaceAcceso).values({ tokenHash: sha256(token), pacienteId, venceEn: new Date(Date.now() + minutos * 60_000) });
  return `${process.env.BETTER_AUTH_URL}/entrar#t=${token}`;
}
/** Un solo uso: el UPDATE condicional hace que solo gane una petición. */
export async function canjearEnlace(token: string) {
  const [e] = await db.update(schema.enlaceAcceso).set({ usadoEn: new Date() })
    .where(and(eq(schema.enlaceAcceso.tokenHash, sha256(token)), isNull(schema.enlaceAcceso.usadoEn), gt(schema.enlaceAcceso.venceEn, new Date()))).returning();
  return e?.pacienteId ?? null;
}
export async function abrirSesionPaciente(pacienteId: string, soloCitaId: string | null) {
  const token = nuevoToken(), venceEn = new Date(Date.now() + HORAS * 3_600_000);
  await db.insert(schema.sesionPaciente).values({ tokenHash: sha256(token), pacienteId, soloCitaId, venceEn });
  (await cookies()).set(COOKIE, token, { httpOnly: true, secure: segura(), sameSite: "lax", path: "/", expires: venceEn });
}
export async function buscarSesion(token: string | undefined): Promise<SesionPaciente | null> {
  if (!token) return null;
  const s = await db.query.sesionPaciente.findFirst({ where: and(eq(schema.sesionPaciente.tokenHash, sha256(token)), gt(schema.sesionPaciente.venceEn, new Date())) });
  return s ? { pacienteId: s.pacienteId, soloCitaId: s.soloCitaId } : null;
}
export const sesionPaciente = async () => buscarSesion((await cookies()).get(COOKIE)?.value);
export async function exigirPaciente() { return (await sesionPaciente()) ?? redirect("/acceder"); }
export async function cerrarSesionPaciente() {
  const c = await cookies(), t = c.get(COOKIE)?.value;
  if (t) await db.delete(schema.sesionPaciente).where(eq(schema.sesionPaciente.tokenHash, sha256(t)));
  c.delete(COOKIE);
}
/** Condición SQL que limita a lo que esta sesión puede ver. Úsala en TODA consulta del paciente. */
export const suyas = (s: SesionPaciente) => and(eq(schema.cita.pacienteId, s.pacienteId),
  s.soloCitaId ? or(eq(schema.cita.id, s.soloCitaId), eq(schema.cita.citaOrigenId, s.soloCitaId)) : undefined);
export const citaDePaciente = (s: SesionPaciente, id: string) => db.query.cita.findFirst({ where: and(eq(schema.cita.id, id), suyas(s)) });
