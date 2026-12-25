// npm run restaurar -- archivo.tmr [--reemplazar]   Restaura y comprueba que todo se pueda descifrar.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { Pool } from "pg";
import { descifrarArchivo } from "./cifra-respaldo";
const [archivo, opcion] = process.argv.slice(2), destino = path.resolve(process.env.DIR_ARCHIVOS || ".datos/archivos"), url = process.env.DATABASE_URL!;
if (!archivo) { console.error("Uso: npm run restaurar -- archivo.tmr [--reemplazar]"); process.exit(1); }
const pool = new Pool({ connectionString: url });
const hay = (await pool.query("select count(*)::int n from pg_tables where schemaname='public'")).rows[0].n > 0 || (fs.existsSync(destino) && fs.readdirSync(destino).length > 0);
if (hay && opcion !== "--reemplazar") { console.error("La base o la carpeta de archivos ya tiene datos. Para borrarlos y restaurar encima agrega --reemplazar."); process.exit(1); }
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "rest-"));
try {
  await descifrarArchivo(archivo, path.join(tmp, "todo.tar")); // comprueba integridad antes de tocar nada
  execFileSync("tar", ["-xf", path.join(tmp, "todo.tar"), "-C", tmp], { stdio: "inherit" });
  if (hay) await pool.query("drop schema public cascade; drop schema if exists drizzle cascade; create schema public;");
  execFileSync("pg_restore", ["--no-owner", "--clean", "--if-exists", "--exit-on-error", "-d", url, path.join(tmp, "base.dump")], { stdio: "inherit" });
  fs.mkdirSync(destino, { recursive: true });
  // El volumen puede estar montado: se vacía por dentro, no se borra.
  for (const f of fs.readdirSync(destino)) fs.rmSync(path.join(destino, f), { recursive: true });
  if (fs.existsSync(path.join(tmp, "archivos"))) fs.cpSync(path.join(tmp, "archivos"), destino, { recursive: true });
} finally { fs.rmSync(tmp, { recursive: true, force: true }); await pool.end(); }
const { db, schema } = await import("../src/db"), { leerArchivo } = await import("../src/lib/archivos"), { datosPaciente } = await import("../src/lib/reservas");
const as = await db.select({ id: schema.archivo.id }).from(schema.archivo), ps = await db.select().from(schema.paciente);
for (const a of as) await leerArchivo(a.id);
ps.forEach(datosPaciente);
console.log(`Restaurado y comprobado: ${ps.length} pacientes y ${as.length} archivos se descifran bien.`);
process.exit(0);
