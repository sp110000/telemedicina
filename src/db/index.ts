import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

const g = globalThis as unknown as { __pool?: Pool };
// Una sola piscina, aunque Next y el servidor de WebSocket carguen este archivo por separado.
export const pool = (g.__pool ??= new Pool({ connectionString: process.env.DATABASE_URL, max: 10 }));
export const db = drizzle(pool, { schema });
export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
export { schema };
