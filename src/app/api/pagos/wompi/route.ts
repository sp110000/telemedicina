import { verificarEvento, wompiActivo } from "@/lib/wompi";
import { procesarTransaccion } from "@/lib/pagos";

/** Avisos de Wompi. Apagado responde 404. */
export async function POST(q: Request) {
  if (!wompiActivo()) return new Response(null, { status: 404 });
  const texto = await q.text();
  if (texto.length > 100_000) return new Response(null, { status: 413 });
  let cuerpo: unknown;
  try { cuerpo = JSON.parse(texto); } catch { return new Response(null, { status: 400 }); }
  const t = verificarEvento(cuerpo);
  if (!t) return Response.json({ ok: false, error: "firma" }, { status: 401 });
  return Response.json({ ok: true, resultado: await procesarTransaccion(t) });
}
