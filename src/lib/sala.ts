import { createHmac } from "node:crypto";
import type { WebSocket } from "ws";

export type RolSala = "medico" | "paciente";
type Punto = { ws: WebSocket; par: string };
export type Sala = { medico?: Punto; paciente?: Punto; admitido: boolean; desde?: number };

/**
 * Salas abiertas, en memoria. Next y el servidor de WebSocket corren en el mismo proceso pero cargan
 * sus módulos por separado: por eso viven en globalThis. Nada de lo que pasa por aquí se guarda ni se registra.
 */
const g = globalThis as unknown as { __salas?: Map<string, Sala> };
export const salas = (g.__salas ??= new Map());

export const enviar = (ws: WebSocket | undefined, m: object) => { if (ws?.readyState === 1) ws.send(JSON.stringify(m)); };

export function avisarEstado(citaId: string) {
  const s = salas.get(citaId);
  if (!s) return;
  const base = { t: "estado", medico: !!s.medico, paciente: !!s.paciente, admitido: s.admitido, lleva: s.desde ? Date.now() - s.desde : 0 };
  for (const rol of ["medico", "paciente"] as const) {
    const otro = s[rol === "medico" ? "paciente" : "medico"];
    // Las credenciales TURN y el par solo llegan cuando el médico ya admitió al paciente.
    enviar(s[rol]?.ws, { ...base, ...(s.admitido && { par: otro?.par ?? null, ice: servidoresIce(`${citaId.slice(0, 8)}-${rol}`) }) });
  }
}
export function admitir(citaId: string) { const s = salas.get(citaId); if (s) { s.admitido = true; s.desde ??= Date.now(); avisarEstado(citaId); } }
/** Expulsa a los dos. Quien vuelva a conectarse pasa otra vez por la autorización, que mira el estado de la cita. */
export function cerrarSala(citaId: string, motivo: "cerrada" | "cancelada" | "reprogramada") {
  const s = salas.get(citaId);
  if (!s) return;
  salas.delete(citaId);
  for (const p of [s.medico, s.paciente]) { enviar(p?.ws, { t: "fin", motivo }); p?.ws.close(4003, motivo); }
}
export const enEspera = (citaId: string) => { const s = salas.get(citaId); return !!s?.paciente && !s.admitido; };

const TTL = 600;
/** Credenciales TURN de 10 minutos (mecanismo REST de coturn: HMAC-SHA1 de «vencimiento:usuario»). */
export function servidoresIce(usuario: string) {
  const urls = (process.env.TURN_URLS ?? "").split(",").map((u) => u.trim()).filter(Boolean), secreto = process.env.TURN_SECRETO;
  if (!urls.length || !secreto) return [];
  const username = `${Math.floor(Date.now() / 1000) + TTL}:${usuario}`;
  const stun = urls.filter((u) => u.startsWith("turn:")).slice(0, 1).map((u) => u.replace(/^turn:/, "stun:").replace(/\?.*$/, ""));
  return [{ urls: stun }, { urls, username, credential: createHmac("sha1", secreto).update(username).digest("base64") }];
}
