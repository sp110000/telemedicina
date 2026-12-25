import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, hkdfSync } from "node:crypto";

// AES-256-GCM. La llave vive en LLAVE_DATOS, nunca en la base de datos.
function maestra() {
  const k = Buffer.from(process.env.LLAVE_DATOS ?? "", "base64");
  if (k.length !== 32) throw new Error("LLAVE_DATOS debe tener 32 bytes en base64 (openssl rand -base64 32)");
  return k;
}
const derivada = (uso: string) => Buffer.from(hkdfSync("sha256", maestra(), "telemedicina", uso, 32));

/** `contexto` (tabla, campo e id) queda atado al cifrado: un valor copiado a otra fila no se descifra. */
export function cifrarBytes(datos: Uint8Array, contexto: string) {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", derivada("datos-v1"), iv).setAAD(Buffer.from(contexto));
  const cuerpo = Buffer.concat([c.update(datos), c.final()]);
  return Buffer.concat([Buffer.from([1]), iv, c.getAuthTag(), cuerpo]);
}
export function descifrarBytes(b: Buffer, contexto: string) {
  if (b[0] !== 1) throw new Error("Versión de cifrado desconocida");
  const d = createDecipheriv("aes-256-gcm", derivada("datos-v1"), b.subarray(1, 13)).setAAD(Buffer.from(contexto));
  d.setAuthTag(b.subarray(13, 29));
  return Buffer.concat([d.update(b.subarray(29)), d.final()]);
}
export const cifrar = (texto: string, contexto: string) => cifrarBytes(Buffer.from(texto, "utf8"), contexto).toString("base64");
export const descifrar = (b64: string, contexto: string) => descifrarBytes(Buffer.from(b64, "base64"), contexto).toString("utf8");

/** Para buscar o contar sin guardar el valor. */
export const huellaSecreta = (uso: string, valor: string) => createHmac("sha256", derivada(`hmac-${uso}`)).update(valor).digest("hex");
export const sha256 = (v: string | Uint8Array) => createHash("sha256").update(v).digest("hex");
export const nuevoToken = () => randomBytes(32).toString("base64url");
