import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { auth, roles, type Rol } from "./auth";

/** El personal con el rol pedido y la verificación en dos pasos activa; null si falta algo. */
export async function personal(rol: Rol, h?: Headers) {
  const s = await auth.api.getSession({ headers: h ?? (await headers()) });
  return s && roles(s.user).includes(rol) && s.user.twoFactorEnabled ? s : null;
}
export async function exigirRol(rol: Rol) {
  const s = await auth.api.getSession({ headers: await headers() });
  if (!s) redirect("/ingresar");
  if (!roles(s.user).includes(rol)) redirect(roles(s.user).includes("medico") ? "/medico" : roles(s.user).includes("admin") ? "/admin" : "/");
  if (!s.user.twoFactorEnabled) redirect("/ingresar/activar");
  return s;
}
export const exigirAdmin = () => exigirRol("admin");
/** El médico y su ficha: todo lo clínico se filtra por `medico.id`. */
export async function exigirMedico() {
  const s = await exigirRol("medico");
  const m = await db.query.medico.findFirst({ where: eq(schema.medico.userId, s.user.id) });
  if (!m) redirect("/");
  return { s, m, actor: { tipo: "medico" as const, id: s.user.id } };
}
