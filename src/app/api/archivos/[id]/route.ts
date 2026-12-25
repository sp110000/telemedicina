import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { auditar, type Actor } from "@/lib/auditoria";
import { leerArchivo, respuestaArchivo } from "@/lib/archivos";
import { personal } from "@/lib/sesion";
import { sesionPaciente, suyas } from "@/lib/sesion-paciente";

const { cita, documento, medico, pago } = schema;
/** Documentos: su paciente y su médico. Comprobantes: su paciente y el administrador. Para los demás, no existe. */
async function quien(id: string): Promise<{ actor: Actor; nombre: string } | null> {
  const p = await sesionPaciente();
  if (p) {
    const [d] = await db.select({ id: documento.id }).from(documento).innerJoin(cita, eq(cita.id, documento.citaId)).where(and(eq(documento.archivoId, id), suyas(p)));
    const [c] = d ? [] : await db.select({ id: pago.id }).from(pago).innerJoin(cita, eq(cita.id, pago.citaId)).where(and(eq(pago.comprobanteArchivoId, id), suyas(p)));
    if (d || c) return { actor: { tipo: "paciente", id: p.pacienteId }, nombre: d ? "documento" : "comprobante" };
  }
  const m = await personal("medico");
  if (m) {
    const [d] = await db.select({ id: documento.id }).from(documento).innerJoin(cita, eq(cita.id, documento.citaId)).innerJoin(medico, eq(medico.id, cita.medicoId)).where(and(eq(documento.archivoId, id), eq(medico.userId, m.user.id)));
    if (d) return { actor: { tipo: "medico", id: m.user.id }, nombre: "documento" };
  }
  const a = await personal("admin");
  if (a && (await db.query.pago.findFirst({ where: eq(pago.comprobanteArchivoId, id) }))) return { actor: { tipo: "admin", id: a.user.id }, nombre: "comprobante" };
  return null;
}
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params, q = await quien(id);
  const a = q && (await leerArchivo(id));
  if (!a) return new Response("No encontrado", { status: 404 });
  await auditar(q.actor, `${q.nombre}.descargar`, "archivo", id);
  return respuestaArchivo(a, q.nombre);
}
