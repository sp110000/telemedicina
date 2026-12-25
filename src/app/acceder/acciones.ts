"use server";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { volver } from "@/lib/acciones";
import { intentarCorreo } from "@/lib/correo";
import { DemasiadosIntentos, ip, limitar } from "@/lib/limite";
import { abrirSesionPaciente, canjearEnlace, cerrarSesionPaciente, crearEnlace } from "@/lib/sesion-paciente";
import { auditar } from "@/lib/auditoria";

/** Responde siempre lo mismo: no revela si el correo tiene citas. */
export async function pedirEnlace(f: FormData) {
  const c = z.string().trim().toLowerCase().pipe(z.email()).safeParse(f.get("correo"));
  if (!c.success) volver("/acceder", { error: "Escribe un correo válido." });
  try { await limitar("enlace-ip", await ip(), 10, 60); await limitar("enlace-correo", c.data, 3, 15); }
  catch (e) { if (e instanceof DemasiadosIntentos) volver("/acceder", { error: e.message }); throw e; }
  const ps = await db.query.paciente.findMany({ where: eq(schema.paciente.correo, c.data), limit: 10 });
  if (ps.length) {
    const lineas = await Promise.all(ps.map(async (p) => `${ps.length > 1 ? `Paciente ${p.nombres[0]}. ${p.apellidos[0]}.:\n` : ""}${await crearEnlace(p.id, 20)}`));
    void intentarCorreo({ para: c.data, asunto: "Tu enlace para entrar", texto: `Entra a tus citas. El enlace sirve una sola vez y vence en 20 minutos:\n\n${lineas.join("\n\n")}\n\nSi no lo pediste, ignora este mensaje.` });
  }
  volver("/acceder", { ok: "Si ese correo tiene citas, te enviamos un enlace. Revisa también el correo no deseado." });
}
export async function entrar(token: string): Promise<{ error: string }> {
  try { await limitar("canje", await ip(), 30, 15); } catch { return { error: "Demasiados intentos. Espera unos minutos." }; }
  const id = typeof token === "string" && token.length < 100 ? await canjearEnlace(token) : null;
  if (!id) return { error: "El enlace ya se usó o venció. Pide uno nuevo." };
  await abrirSesionPaciente(id, null);
  await auditar({ tipo: "paciente", id }, "sesion.abrir", "paciente", id);
  redirect("/mi");
}
export async function salirPaciente() { await cerrarSesionPaciente(); }
