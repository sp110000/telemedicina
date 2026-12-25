import "./src/lib/entorno";
import { createServer } from "node:http";
import { parse } from "node:url";
import next from "next";
import { WebSocketServer, type WebSocket } from "ws";
import { and, inArray, isNotNull, lt, sql } from "drizzle-orm";
import { db, schema } from "./src/db";
import { autorizarSala } from "./src/lib/acceso-sala";
import { avisarEstado, enviar, salas, type RolSala } from "./src/lib/sala";
import { vencerPagos } from "./src/lib/pagos";
import { baseUrl } from "./src/lib/config";

const puerto = Number(process.env.PORT ?? 3000), dev = process.env.NODE_ENV !== "production";
const app = next({ dev, port: puerto });
await app.prepare();
const web = createServer((q, r) => app.getRequestHandler()(q, r, parse(q.url!, true)));
const wss = new WebSocketServer({ noServer: true, maxPayload: 64 * 1024 });
const otroUpgrade = app.getUpgradeHandler();

web.on("upgrade", async (q, socket, cabeza) => {
  try {
    const u = new URL(q.url!, baseUrl());
    if (u.pathname !== "/ws") return void otroUpgrade(q, socket, cabeza);
    const rol = u.searchParams.get("rol") as RolSala, citaId = u.searchParams.get("cita") ?? "", par = u.searchParams.get("par") ?? "";
    // El origen evita que otra página use las cookies del participante.
    const ok = q.headers.origin === new URL(baseUrl()).origin && ["medico", "paciente"].includes(rol) && /^[0-9a-f-]{36}$/.test(par)
      && (await autorizarSala(citaId, rol, new Headers({ cookie: q.headers.cookie ?? "" })));
    if (!ok) { socket.write("HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n"); return void socket.destroy(); }
    wss.handleUpgrade(q, socket, cabeza, (ws) => entrar(ws, citaId, rol, par, ok.admitidoEn));
  } catch { socket.destroy(); }
});

const vivos = new WeakSet<WebSocket>();
function entrar(ws: WebSocket, citaId: string, rol: RolSala, par: string, admitidoEn: Date | null) {
  const sala = salas.get(citaId) ?? { admitido: false };
  salas.set(citaId, sala);
  if (admitidoEn) { sala.admitido = true; sala.desde = admitidoEn.getTime(); }
  // Una conexión por persona: la nueva reemplaza a la anterior.
  const anterior = sala[rol];
  sala[rol] = { ws, par };
  if (anterior) anterior.ws.close(anterior.par === par ? 4000 : 4001, "otra conexión");
  vivos.add(ws);
  ws.on("pong", () => vivos.add(ws));
  ws.on("error", () => ws.terminate());
  let fichas = 200;
  const recarga = setInterval(() => { fichas = 200; }, 10_000);
  ws.on("message", (bruto) => {
    if (salas.get(citaId)?.[rol]?.ws !== ws || --fichas < 0) return;
    let m: { t?: string; d?: unknown; texto?: unknown };
    try { m = JSON.parse(bruto.toString()); } catch { return; }
    if (m.t === "ping") return enviar(ws, { t: "pong" });
    if (m.t === "ice") return avisarEstado(citaId); // credenciales TURN nuevas
    if (!sala.admitido) return; // en la sala de espera no pasa nada hacia el otro lado
    const otro = sala[rol === "medico" ? "paciente" : "medico"]?.ws;
    if (m.t === "senal") enviar(otro, { t: "senal", d: m.d, de: par });
    if (m.t === "chat" && typeof m.texto === "string" && m.texto.trim()) enviar(otro, { t: "chat", texto: m.texto.slice(0, 1000) });
  });
  ws.on("close", () => {
    clearInterval(recarga);
    if (salas.get(citaId) !== sala || sala[rol]?.ws !== ws) return;
    delete sala[rol];
    if (!sala.medico && !sala.paciente) salas.delete(citaId); else avisarEstado(citaId);
  });
  avisarEstado(citaId);
}
setInterval(() => {
  for (const ws of wss.clients) { if (!vivos.has(ws)) ws.terminate(); else { vivos.delete(ws); ws.ping(); } }
}, 15_000);

async function limpieza() {
  await vencerPagos();
  const hace = (h: number) => new Date(Date.now() - h * 3_600_000);
  // Las notas son temporales: se borran 24 h después de cerrar. El registro oficial está en el consultorio.
  await db.update(schema.cita).set({ notasCif: null }).where(and(isNotNull(schema.cita.notasCif), lt(schema.cita.cerradaEn, hace(24))));
  await db.delete(schema.limite).where(lt(schema.limite.ventana, hace(24)));
  await db.delete(schema.enlaceAcceso).where(lt(schema.enlaceAcceso.venceEn, hace(24)));
  await db.delete(schema.sesionPaciente).where(lt(schema.sesionPaciente.venceEn, sql`now()`));
  // Quien confirmó y nunca entró: deja de estar pendiente al día siguiente.
  await db.update(schema.cita).set({ estado: "no_asistio" }).where(and(inArray(schema.cita.estado, ["confirmada"]), lt(schema.cita.fin, hace(24))));
}
const tarea = () => limpieza().catch((e) => console.error("Limpieza:", (e as Error).message));
void tarea();
setInterval(tarea, 60_000);

web.listen(puerto, () => console.log(`Telemedicina en ${baseUrl()} (${process.env.ATENCION_REAL === "true" ? "ATENCIÓN REAL" : "demostración"})`));
for (const s of ["SIGTERM", "SIGINT"] as const) process.on(s, () => { web.close(); for (const c of wss.clients) c.close(1012, "reinicio"); setTimeout(() => process.exit(0), 500); });
