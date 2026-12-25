import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { auditar } from "@/lib/auditoria";
import { descifrar } from "@/lib/cifrado";
import { datosPaciente } from "@/lib/reservas";
import { personal } from "@/lib/sesion";

/** Datos del paciente para llevarlos al consultorio, con los nombres de campo de su modelo `FichaPaciente`. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const s = await personal("medico"), { id } = await params;
  if (!s) return new Response("No encontrado", { status: 404 });
  const [f] = await db.select({ c: schema.cita, p: schema.paciente }).from(schema.cita).innerJoin(schema.paciente, eq(schema.paciente.id, schema.cita.pacienteId))
    .innerJoin(schema.medico, eq(schema.medico.id, schema.cita.medicoId)).where(and(eq(schema.cita.id, id), eq(schema.medico.userId, s.user.id)));
  if (!f) return new Response("No encontrado", { status: 404 });
  const p = datosPaciente(f.p), [primerApellido, ...resto] = p.apellidos.split(/\s+/), r = f.c.representante;
  await auditar({ tipo: "medico", id: s.user.id }, "paciente.exportar", "cita", id);
  return new Response(JSON.stringify({
    formato: "historiasclinicas.net/telemedicina-paciente", version: 1, creado: new Date().toISOString(), consulta: f.c.inicio.toISOString(),
    paciente: { primerApellido, segundoApellido: resto.join(" "), nombres: p.nombres, tipoDocumento: p.tipoDocumento, numeroDocumento: p.documento, fechaNacimiento: p.nacimiento, telefono: p.celular, correo: p.correo,
      ...(f.c.emergenciaCif && { contactoEmergencia: descifrar(f.c.emergenciaCif, `cita:${id}:emergencia`) }),
      ...(r && { acompananteNombre: r.nombre, acompananteParentesco: r.parentesco }) },
  }, null, 2), { headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "private, no-store", "Content-Disposition": 'attachment; filename="paciente_telemedicina.json"' } });
}
