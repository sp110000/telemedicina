import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { fechaCorta } from "@/lib/fechas";
import { exigirAdmin } from "@/lib/sesion";
import { EstadoCita, EstadoPago } from "@/components/comunes";
export const metadata = { title: "Reservas" };
// Sin motivo, documentos ni notas: la consulta SQL ni siquiera los pide.
export default async function P() {
  await exigirAdmin();
  const fs = await db.select({ id: schema.cita.id, inicio: schema.cita.inicio, estado: schema.cita.estado, control: schema.cita.citaOrigenId, n: schema.paciente.nombres, a: schema.paciente.apellidos, correo: schema.paciente.correo, pago: schema.pago.estado }).from(schema.cita).innerJoin(schema.paciente, eq(schema.paciente.id, schema.cita.pacienteId)).innerJoin(schema.pago, eq(schema.pago.citaId, schema.cita.id)).orderBy(desc(schema.cita.inicio)).limit(300);
  return (<div className="ancho"><h1>Reservas</h1><p className="suave">El motivo y los documentos solo los ve el médico.</p><div className="tabla" tabIndex={0} role="region" aria-label="Reservas"><table><thead><tr><th>Fecha</th><th>Paciente</th><th>Correo</th><th>Cita</th><th>Pago</th></tr></thead><tbody>{fs.map((f) => <tr key={f.id}><td>{fechaCorta(f.inicio)}</td><td>{f.n} {f.a}{f.control && " (control)"}</td><td>{f.correo}</td><td><EstadoCita e={f.estado} /></td><td><EstadoPago e={f.pago} /></td></tr>)}</tbody></table></div></div>);
}
