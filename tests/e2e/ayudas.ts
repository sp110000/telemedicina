import { createHmac } from "node:crypto";
import { expect, type Browser, type BrowserContext, type Page } from "@playwright/test";
import { Pool } from "pg";
import { PDFDocument } from "pdf-lib";

export const bd = new Pool({ connectionString: process.env.DATABASE_URL || "postgresql://telemedicina:telemedicina@localhost:5432/telemedicina" });
export const CLAVE = process.env.CLAVE_DEMO || "demo-local-123456";
export const estado = (rol: "medico" | "admin") => `test-results/.sesion/${rol}.json`;
export function totp(clave: string, t = Date.now()) {
  const abc = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567", bits = [...clave.replace(/=+$/, "")].map((c) => abc.indexOf(c).toString(2).padStart(5, "0")).join("");
  const k = Buffer.from(bits.match(/.{8}/g)!.map((b) => parseInt(b, 2))), n = Buffer.alloc(8);
  n.writeBigUInt64BE(BigInt(Math.floor(t / 30_000)));
  const h = createHmac("sha1", k).update(n).digest(), o = h[19] & 15;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}
export async function pdf(texto = "Documento sintetico de prueba") { const d = await PDFDocument.create(); d.addPage([300, 300]).drawText(texto, { size: 12, x: 20, y: 200 }); return Buffer.from(await d.save()); }
export const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
let n = Date.now() % 1_000_000;
export const persona = () => { n++; return { nombres: "Paciente", apellidos: `Sintético ${n}`, documento: `99${n}`, correo: `p${n}@ejemplo.test`, celular: "3000000000", nacimiento: "1990-05-20" }; };

/** Reserva por la interfaz. Devuelve el id de la cita. */
export async function reservar(p: Page, d = persona(), o: { indice?: number; menor?: boolean } = {}) {
  await p.goto("/reservar");
  if (o.indice != null) await p.locator(".dias button").nth(1).click(); // mañana: siempre hay cupo
  await p.locator(".horas label").nth(o.indice ?? 0).click();
  await p.getByLabel("Nombres").fill(d.nombres); await p.getByLabel("Apellidos").fill(d.apellidos);
  await p.getByLabel("Número de documento").fill(d.documento); await p.getByLabel("Fecha de nacimiento").fill(d.nacimiento);
  await p.getByLabel("Celular").fill(d.celular); await p.getByLabel("Correo").fill(d.correo);
  if (o.menor) { await p.getByLabel("Nombre completo del representante").fill("Representante Ficticio"); await p.getByLabel("Documento del representante").fill("88112233"); await p.getByLabel("¿El menor está de acuerdo?").selectOption("si"); }
  await p.getByLabel("Motivo de la consulta").fill("Motivo sintético secreto 4711");
  for (const x of [/consentimiento informado y lo acepto/, /Autorizo el tratamiento/, /no es para urgencias/]) await p.getByRole("checkbox", { name: x }).check();
  await p.getByRole("button", { name: "Reservar", exact: true }).click();
  await p.waitForURL(/\/mi\/citas\/[0-9a-f-]{36}$/);
  return p.url().split("/").pop()!;
}
export async function subirComprobante(p: Page) {
  await p.getByLabel("Comprobante").setInputFiles({ name: "comprobante.png", mimeType: "image/png", buffer: PNG });
  await p.getByRole("button", { name: "Enviar comprobante" }).click();
  await expect(p.getByText("Recibimos tu comprobante")).toBeVisible();
}
export const referencia = async (id: string) => (await bd.query("select referencia from pago where cita_id=$1", [id])).rows[0].referencia as string;
export async function aprobar(a: Page, id: string) {
  await a.goto("/admin");
  await a.getByRole("region", { name: `Pago ${await referencia(id)}` }).getByRole("button", { name: "Aprobar" }).click();
  await expect(a.getByText("Pago aprobado y cita confirmada.")).toBeVisible();
}
/** Mueve la cita a «ahora» para poder abrir la sala. Solo en la base de pruebas. */
export async function traerAhora(id: string) {
  await bd.query("update cita set estado='cancelada' where id<>$1 and estado in ('confirmada','en_curso','cerrada','pendiente_pago') and tstzrange(inicio,ocupado_hasta) && tstzrange(now(), now()+interval '30 minutes')", [id]);
  await bd.query("update cita set inicio=now(), fin=now()+interval '20 minutes', ocupado_hasta=now()+interval '30 minutes' where id=$1", [id]);
}
export async function citaLista(b: Browser, admin: Page): Promise<{ id: string; ctx: BrowserContext; p: Page }> {
  const ctx = await b.newContext(), p = await ctx.newPage(), id = await reservar(p, persona(), { indice: 3 });
  await subirComprobante(p); await aprobar(admin, id); await traerAhora(id);
  return { id, ctx, p };
}
export async function prepararse(p: Page, id: string) {
  await p.goto(`/mi/citas/${id}/preparar`);
  await p.getByRole("button", { name: "Probar cámara y micrófono" }).click();
  await expect(p.getByText("Tu micrófono funciona.")).toBeVisible();
  await expect(p.getByText("Tu conexión sirve para la videollamada.")).toBeVisible();
  await p.getByLabel("Dirección actual").fill("Calle Ficticia 1"); await p.getByLabel("Ciudad o municipio").fill("Bogotá");
  await p.getByLabel("Nombre").fill("Contacto Ficticio"); await p.getByLabel("Celular").fill("3000000001");
  await p.getByRole("checkbox").check();
  await p.getByRole("button", { name: "Entrar a la sala de espera" }).click();
  await expect(p.getByText("Estás en la sala de espera")).toBeVisible();
}
/** Envuelve RTCPeerConnection en el navegador de prueba para leer getStats() y, si se pide, obligar el relay. */
export async function espiar(c: BrowserContext, relay = false) {
  await c.addInitScript((relay) => {
    const O = RTCPeerConnection, w = window as unknown as { pcs: RTCPeerConnection[]; RTCPeerConnection: unknown };
    w.pcs = [];
    w.RTCPeerConnection = class extends O { constructor(x?: RTCConfiguration) { super({ ...x, ...(relay && { iceTransportPolicy: "relay" as const }) }); w.pcs.push(this); }
      setConfiguration(x: RTCConfiguration) { super.setConfiguration({ ...x, ...(relay && { iceTransportPolicy: "relay" as const }) }); } };
  }, relay);
}
export const medir = (p: Page) => p.evaluate(async () => {
  const pc = (window as unknown as { pcs: RTCPeerConnection[] }).pcs.filter((x) => x.connectionState === "connected").pop();
  const r = { cuadros: 0, audio: 0, energia: 0, salida: 0, tipo: "", remoto: "", ancho: 0 };
  if (!pc) return r;
  const s = await pc.getStats(); const m = new Map<string, Record<string, unknown>>(); s.forEach((x) => m.set(x.id, x));
  for (const x of m.values()) {
    if (x.type === "inbound-rtp" && x.kind === "video") { r.cuadros = Number(x.framesDecoded ?? 0); r.ancho = Number(x.frameWidth ?? 0); }
    if (x.type === "inbound-rtp" && x.kind === "audio") { r.audio = Number(x.totalSamplesReceived ?? 0); r.energia = Number(x.totalAudioEnergy ?? 0); }
    if (x.type === "outbound-rtp" && x.kind === "video") r.salida = Number(x.framesEncoded ?? 0);
    if (x.type === "candidate-pair" && x.nominated && x.state === "succeeded") { r.tipo = String(m.get(x.localCandidateId as string)?.candidateType); r.remoto = String(m.get(x.remoteCandidateId as string)?.candidateType); }
  }
  return r;
});
/** Exige que en `p` sigan llegando cuadros de video y audio con sonido. */
export async function recibe(p: Page, espera = 40_000) {
  await expect(p.locator("[data-fase=conectada]")).toBeVisible({ timeout: espera });
  await expect.poll(async () => { const a = await medir(p); await p.waitForTimeout(1200); const b = await medir(p); return b.cuadros > a.cuadros + 3 && b.audio > a.audio && b.energia > a.energia; }, { timeout: espera }).toBe(true);
  return medir(p);
}
/** Libera la agenda sintética: cada prueba empieza con el próximo horario disponible. */
export const despejar = async () => { await bd.query("update cita set estado='cancelada' where estado in ('pendiente_pago','confirmada','en_curso','cerrada')"); await bd.query("delete from limite"); };
