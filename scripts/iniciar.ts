// Deja lista la base al arrancar: publica el consentimiento borrador si no hay ninguno.
import { db, schema } from "../src/db";
import { DATOS_BORRADOR, TEXTO_BORRADOR, VERSION_BORRADOR } from "../src/lib/consentimiento-borrador";
if (!(await db.query.consentimientoVersion.findFirst())) await db.insert(schema.consentimientoVersion).values({ version: VERSION_BORRADOR, texto: TEXTO_BORRADOR, textoDatos: DATOS_BORRADOR, borrador: true, vigente: true });
process.exit(0);
