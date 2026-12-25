import fs from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { db, schema, type Tx } from "@/db";
import { cifrarBytes, descifrarBytes, sha256 } from "./cifrado";

export type Clase = "comprobante" | "documento" | "foto";
export class ArchivoInvalido extends Error {}
const MB = 1024 * 1024;
const REGLAS: Record<Clase, { max: number; tipos: string[]; pide: string }> = {
  comprobante: { max: 5 * MB, tipos: ["application/pdf", "image/jpeg", "image/png"], pide: "una imagen JPG o PNG, o un PDF, de hasta 5 MB" },
  documento: { max: 10 * MB, tipos: ["application/pdf"], pide: "un PDF de hasta 10 MB" },
  foto: { max: 3 * MB, tipos: ["image/jpeg", "image/png"], pide: "una imagen JPG o PNG de hasta 3 MB" },
};
/** El tipo sale del contenido, no del nombre ni de lo que diga el navegador. */
export function tipoReal(b: Buffer): string | null {
  if (b.subarray(0, 5).toString("latin1") === "%PDF-" && b.subarray(-2048).toString("latin1").includes("%%EOF")) return "application/pdf";
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  return null;
}
export function validar(b: Buffer, clase: Clase) {
  const r = REGLAS[clase], tipo = tipoReal(b);
  if (!b.length || b.length > r.max || !tipo || !r.tipos.includes(tipo)) throw new ArchivoInvalido(`Sube ${r.pide}.`);
  if (tipo === "application/pdf" && /\/(JavaScript|JS|Launch)\b/.test(b.toString("latin1"))) throw new ArchivoInvalido("El PDF tiene código ejecutable y no se puede aceptar.");
  return tipo;
}
const ruta = (id: string) => path.join(process.env.DIR_ARCHIVOS || ".datos/archivos", id.slice(0, 2), id);
const contexto = (id: string, clase: string) => `archivo:${id}:${clase}`;

export async function guardarArchivo(f: File, clase: Clase, tx?: Tx) {
  if (f.size > REGLAS[clase].max) throw new ArchivoInvalido(`Sube ${REGLAS[clase].pide}.`);
  const b = Buffer.from(await f.arrayBuffer()), tipo = validar(b, clase), id = randomUUID();
  await fs.mkdir(path.dirname(ruta(id)), { recursive: true, mode: 0o700 });
  await fs.writeFile(ruta(id), cifrarBytes(b, contexto(id, clase)), { mode: 0o600, flag: "wx" });
  await (tx ?? db).insert(schema.archivo).values({ id, clase, tipo, bytes: b.length, sha256: sha256(b) });
  return id;
}
export async function leerArchivo(id: string) {
  const a = await db.query.archivo.findFirst({ where: eq(schema.archivo.id, id) });
  if (!a) return null;
  const datos = descifrarBytes(await fs.readFile(ruta(id)), contexto(id, a.clase));
  if (sha256(datos) !== a.sha256) throw new Error("El archivo no coincide con su huella");
  return { ...a, datos };
}
const EXT: Record<string, string> = { "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png" };
export function respuestaArchivo(a: { tipo: string; datos: Buffer }, nombre: string, enLinea = false) {
  return new Response(new Uint8Array(a.datos), { headers: {
    "Content-Type": a.tipo, "Content-Length": String(a.datos.length), "Cache-Control": enLinea ? "public, max-age=300" : "private, no-store",
    "Content-Disposition": `${enLinea ? "inline" : "attachment"}; filename="${nombre}.${EXT[a.tipo] ?? "bin"}"`,
    "Content-Security-Policy": "default-src 'none'; sandbox", "X-Content-Type-Options": "nosniff",
  } });
}
