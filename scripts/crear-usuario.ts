// npm run crear-usuario -- correo "Nombre" medico,admin   → envía un enlace para definir la contraseña.
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { db, schema } from "../src/db";
import { auth } from "../src/lib/auth";
import { auditar } from "../src/lib/auditoria";
const [correo = "", nombre = "", rol = ""] = process.argv.slice(2);
if (!/^\S+@\S+\.\S+$/.test(correo) || !nombre || !["medico", "admin", "medico,admin"].includes(rol)) { console.error('Uso: npm run crear-usuario -- correo "Nombre" medico|admin|medico,admin'); process.exit(1); }
const email = correo.toLowerCase();
if (await db.query.user.findFirst({ where: eq(schema.user.email, email) })) { console.error("Ese usuario ya existe."); process.exit(1); }
const id = randomUUID();
await db.transaction(async (tx) => {
  await tx.insert(schema.user).values({ id, email, name: nombre, role: rol, emailVerified: true });
  if (rol.includes("medico")) await tx.insert(schema.medico).values({ id: randomUUID(), userId: id, nombre, slug: nombre.toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") });
  await auditar({ tipo: "sistema" }, "usuario.crear", "user", id, { rol }, tx);
});
await auth.api.requestPasswordReset({ body: { email } });
console.log("Usuario creado. Enviamos el enlace para definir la contraseña.");
process.exit(0);
