import os from "node:os";
import path from "node:path";
import { PRUEBAS } from "./base";
Object.assign(process.env, { DATABASE_URL: PRUEBAS, LLAVE_DATOS: Buffer.alloc(32, 7).toString("base64"), TURN_SECRETO: "secreto-de-prueba", TURN_URLS: "turn:turno.test:3478?transport=udp", BETTER_AUTH_URL: "http://localhost:3000", ATENCION_REAL: "false", WOMPI_ACTIVO: "1", DIR_ARCHIVOS: path.join(os.tmpdir(), "tm-pruebas"), CLAVE_RESPALDO: "clave-de-respaldo-de-prueba-123" });
