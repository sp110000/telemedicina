import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from "node:crypto";
import fs from "node:fs";
import { pipeline } from "node:stream/promises";
// Formato: «TMR1» + sal(16) + iv(12) + contenido AES-256-GCM + etiqueta(16).
const MAGIA = Buffer.from("TMR1");
function llave(sal: Buffer) {
  const c = process.env.CLAVE_RESPALDO ?? "";
  if (c.length < 24) throw new Error("CLAVE_RESPALDO debe tener al menos 24 caracteres");
  return scryptSync(c, sal, 32, { N: 32768, r: 8, maxmem: 64 * 1024 * 1024 });
}
export async function cifrarArchivo(de: string, a: string) {
  const sal = randomBytes(16), iv = randomBytes(12), c = createCipheriv("aes-256-gcm", llave(sal), iv), s = fs.createWriteStream(a, { mode: 0o600, flags: "wx" });
  s.write(Buffer.concat([MAGIA, sal, iv]));
  await pipeline(fs.createReadStream(de), c, s, { end: false });
  await new Promise<void>((si, no) => s.end(c.getAuthTag(), (e?: Error | null) => (e ? no(e) : si())));
}
/** Falla si la clave no es la correcta o el archivo fue alterado: no uses el resultado antes de que termine. */
export async function descifrarArchivo(de: string, a: string) {
  const f = await fs.promises.open(de), { size } = await f.stat(), cab = Buffer.alloc(32), tag = Buffer.alloc(16);
  await f.read(cab, 0, 32, 0); await f.read(tag, 0, 16, size - 16); await f.close();
  if (size < 48 || !cab.subarray(0, 4).equals(MAGIA)) throw new Error("No es un respaldo de esta plataforma");
  const d = createDecipheriv("aes-256-gcm", llave(cab.subarray(4, 20)), cab.subarray(20, 32)).setAuthTag(tag);
  try { await pipeline(fs.createReadStream(de, { start: 32, end: size - 17 }), d, fs.createWriteStream(a, { mode: 0o600 })); }
  catch { fs.rmSync(a, { force: true }); throw new Error("La clave no coincide o el respaldo está dañado"); }
}
