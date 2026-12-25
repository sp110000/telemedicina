// Crea de cero una base aparte (telemedicina_pruebas): nunca toca la de desarrollo.
import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
export const ADMIN = process.env.PG_ADMIN || "postgresql://telemedicina:telemedicina@localhost:5432/postgres";
export const PRUEBAS = ADMIN.replace(/\/[^/]*$/, "/telemedicina_pruebas");
export default async function prepararBase() {
  const a = new Pool({ connectionString: ADMIN });
  await a.query("drop database if exists telemedicina_pruebas with (force)"); await a.query("create database telemedicina_pruebas"); await a.end();
  const p = new Pool({ connectionString: PRUEBAS }); await migrate(drizzle(p), { migrationsFolder: "./drizzle" }); await p.end();
}
