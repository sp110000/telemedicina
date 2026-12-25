// Datos sintéticos para probar. Nunca corre con la atención real encendida ni sobre una base con médicos.
import { randomBytes, randomUUID } from "node:crypto";
import { db, schema } from "../src/db";
import { auth } from "../src/lib/auth";
import { horariosLibres } from "../src/lib/agenda";
import { consentimientoVigente } from "../src/lib/ajustes";
import { esquemaReserva, reservar } from "../src/lib/reservas";
if (process.env.ATENCION_REAL === "true") { console.error("La atención real está encendida: no se siembran datos."); process.exit(1); }
if (await db.query.medico.findFirst()) { console.log("Ya hay datos: no se cambió nada."); process.exit(0); }
const clave = process.env.CLAVE_DEMO || randomBytes(9).toString("base64url"), hash = await (await auth.$context).password.hash(clave);
const crear = async (email: string, name: string, role: string) => {
  const id = randomUUID();
  await db.insert(schema.user).values({ id, email, name, role, emailVerified: true });
  await db.insert(schema.account).values({ id: randomUUID(), userId: id, accountId: id, providerId: "credential", password: hash });
  return id;
};
const userId = await crear("medico@ejemplo.test", "Santiago Polo, MD", "medico,admin");
await crear("admin@ejemplo.test", "Administrador de prueba", "admin");
// Todo el día y sin anticipación, para poder probar la videollamada en cualquier momento.
const [m] = await db.insert(schema.medico).values({ id: randomUUID(), userId, slug: "santiago-polo", nombre: "Santiago Polo, MD", titulo: "Médico general", idiomas: "Español", precioCop: 50_000, precioControlCop: 0, duracionMin: 20, entreCitasMin: 10, maximoDiario: 48, anticipacionHoras: 0, ventanaDias: 7 }).returning();
await db.insert(schema.horario).values([0, 1, 2, 3, 4, 5, 6].map((dia) => ({ id: randomUUID(), medicoId: m.id, dia, desdeMin: 0, hastaMin: 1440 })));
const versionConsentimiento = (await consentimientoVigente())!.version, libres = await horariosLibres(m);
for (const [i, [nombres, apellidos, documento]] of [["Paciente", "Ficticio Uno", "900000001"], ["Paciente", "Ficticio Dos", "900000002"]].entries())
  await reservar({ medico: m, datos: esquemaReserva.parse({ inicio: libres[60 + i * 5].toISOString(), tipoDocumento: "CC", documento, nombres, apellidos, nacimiento: "1990-01-15", celular: `300000000${i + 1}`, correo: `paciente${i + 1}@ejemplo.test`, motivo: "Motivo sintético de prueba", versionConsentimiento, consentimiento: "si", autorizaDatos: "si", noUrgencia: "si" }) });
console.log(`\nDatos sintéticos listos.\n  Médico y administrador: medico@ejemplo.test\n  Solo administrador:     admin@ejemplo.test\n  Contraseña de ambos:    ${clave}\nAl entrar por primera vez se activa la verificación en dos pasos.\n`);
process.exit(0);
