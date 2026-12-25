import { headers } from "next/headers";
import { sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { huellaSecreta } from "./cifrado";

export class DemasiadosIntentos extends Error { constructor() { super("Demasiados intentos. Espera unos minutos e inténtalo de nuevo."); } }
/** Cuenta un intento; la clave se guarda como huella. Lanza al pasar de `max` en la ventana. */
export async function limitar(uso: string, valor: string, max: number, minutos: number) {
  const ms = minutos * 60_000, ventana = new Date(Math.floor(Date.now() / ms) * ms);
  const [r] = await db.insert(schema.limite).values({ clave: huellaSecreta("limite", `${uso}:${valor}`), ventana, cuenta: 1 })
    .onConflictDoUpdate({ target: [schema.limite.clave, schema.limite.ventana], set: { cuenta: sql`${schema.limite.cuenta} + 1` } }).returning();
  if (r.cuenta > max) throw new DemasiadosIntentos();
}
/** Caddy reemplaza X-Forwarded-For con la IP real; la aplicación no se expone directo. */
export async function ip() { return (await headers()).get("x-forwarded-for")?.split(",").pop()?.trim() || "local"; }
