import nodemailer from "nodemailer";
import fs from "node:fs";
import path from "node:path";
import { atencionReal } from "./config";

/** Los correos no llevan motivo, diagnóstico ni nombre de documentos. */
export async function enviarCorreo(c: { para: string; asunto: string; texto: string }) {
  const asunto = atencionReal() ? c.asunto : `[Demostración] ${c.asunto}`;
  const { SMTP_USER: user, SMTP_PASS: pass } = process.env;
  if (!user || !pass) {
    if (process.env.CORREO_BUZON_LOCAL !== "1") throw new Error("Falta configurar SMTP");
    const dir = path.join(process.cwd(), ".correos");
    fs.mkdirSync(dir, { recursive: true });
    fs.appendFileSync(path.join(dir, "buzon.jsonl"), JSON.stringify({ ...c, asunto, fecha: new Date().toISOString() }) + "\n");
    return;
  }
  const t = nodemailer.createTransport({ host: process.env.SMTP_HOST || "smtp.gmail.com", port: 465, secure: true, auth: { user, pass } });
  await t.sendMail({ from: `"${process.env.CORREO_NOMBRE || "Telemedicina"}" <${user}>`, to: c.para, subject: asunto, text: c.texto });
}
/** Después de confirmar la transacción: un correo caído no deshace una cita. */
export async function intentarCorreo(c: Parameters<typeof enviarCorreo>[0]) {
  try { await enviarCorreo(c); return true; } catch (e) { console.error("No se pudo enviar un correo:", (e as Error).message); return false; }
}
