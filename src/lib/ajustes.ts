import { z } from "zod";
import { db, schema } from "@/db";
import { atencionReal } from "./config";

export const esquemaBanco = z.object({ banco: z.string().trim().max(80), tipoCuenta: z.string().trim().max(40), cuenta: z.string().trim().max(40), titular: z.string().trim().max(120), documentoTitular: z.string().trim().max(40), instrucciones: z.string().trim().max(500) });
export type Banco = z.infer<typeof esquemaBanco>;
const DEMO: Banco = { banco: "Banco de demostración", tipoCuenta: "Ahorros", cuenta: "000-000000-00", titular: "Cuenta ficticia", documentoTitular: "000000", instrucciones: "No transfieras dinero: es una demostración. Sube cualquier imagen como comprobante." };

export async function leerBanco(): Promise<Banco | null> {
  const a = await db.query.ajuste.findFirst({ where: (t, { eq }) => eq(t.clave, "banco") });
  const b = a ? esquemaBanco.safeParse(JSON.parse(a.valor)) : null;
  return b?.success && b.data.cuenta ? b.data : null;
}
/** Lo que ve el paciente. En demostración nunca salen los datos reales. */
export const bancoParaPagar = async () => (atencionReal() ? leerBanco() : DEMO);
export async function guardarBanco(b: Banco) {
  const valor = JSON.stringify(b);
  await db.insert(schema.ajuste).values({ clave: "banco", valor }).onConflictDoUpdate({ target: schema.ajuste.clave, set: { valor } });
}
export const consentimientoVigente = () => db.query.consentimientoVersion.findFirst({ where: (t, { eq }) => eq(t.vigente, true) });

/** Con ATENCION_REAL=true no se reserva hasta que no falte nada de esto. */
export async function faltaParaAtencionReal(m: { registro: string; precioCop: number | null }) {
  const [banco, c] = await Promise.all([leerBanco(), consentimientoVigente()]);
  return [!banco && "datos bancarios", !m.registro && "registro médico", m.precioCop == null && "precio", (!c || c.borrador) && "consentimiento aprobado por el médico"].filter(Boolean) as string[];
}
