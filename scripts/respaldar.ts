// Copia cifrada de la base y los archivos en DIR_RESPALDOS. LLAVE_DATOS no va adentro: guárdala aparte.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { cifrarArchivo } from "./cifra-respaldo";
const dir = process.env.DIR_RESPALDOS || "respaldos", archivos = path.resolve(process.env.DIR_ARCHIVOS || ".datos/archivos"), conservar = Number(process.env.RESPALDOS_A_CONSERVAR) || 14;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "resp-"));
try {
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 }); fs.mkdirSync(archivos, { recursive: true });
  // Primero la base: un archivo escrito después sobra, pero nunca falta.
  execFileSync("pg_dump", ["-Fc", "--no-owner", "-f", path.join(tmp, "base.dump"), process.env.DATABASE_URL!], { stdio: "inherit" });
  execFileSync("tar", ["-cf", path.join(tmp, "todo.tar"), "-C", tmp, "base.dump", "-C", archivos, "--transform", "s,^\\.,archivos,", "."], { stdio: "inherit" });
  const destino = path.join(dir, `telemedicina-${new Date().toISOString().replace(/[:.]/g, "-")}.tmr`);
  await cifrarArchivo(path.join(tmp, "todo.tar"), destino);
  for (const v of fs.readdirSync(dir).filter((f) => /^telemedicina-.*\.tmr$/.test(f)).sort().slice(0, -conservar)) fs.rmSync(path.join(dir, v));
  console.log(`Respaldo: ${destino} (${fs.statSync(destino).size} bytes)`);
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
