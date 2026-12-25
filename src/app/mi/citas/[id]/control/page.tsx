import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { horariosLibres } from "@/lib/agenda";
import { consentimientoVigente } from "@/lib/ajustes";
import { edad, pesos } from "@/lib/fechas";
import { citaDePaciente, exigirPaciente } from "@/lib/sesion-paciente";
import { FormularioReserva } from "@/app/reservar/formulario";
import { Urgencias } from "@/components/comunes";
export const metadata = { title: "Reservar un control" };
export default async function P({ params }: { params: Promise<{ id: string }> }) {
  const s = await exigirPaciente(), c = await citaDePaciente(s, (await params).id);
  if (!c || c.estado !== "cerrada") notFound();
  const [m, p, k] = await Promise.all([db.query.medico.findFirst({ where: eq(schema.medico.id, c.medicoId) }), db.query.paciente.findFirst({ where: eq(schema.paciente.id, c.pacienteId) }), consentimientoVigente()]);
  const precio = m!.precioControlCop ?? m!.precioCop, e = edad(p!.nacimiento);
  if (!m!.activo || !k || precio == null) return <div className="ancho"><h1>Reservar un control</h1><p className="alerta">La agenda no está abierta por ahora.</p></div>;
  return (<div className="ancho" style={{ maxWidth: 760 }}><h1>Reservar un control</h1><p className="suave">{m!.nombre} · {m!.duracionMin} minutos · {precio ? pesos(precio) : "Sin costo"}</p><Urgencias />
    <FormularioReserva libres={(await horariosLibres(m!)).map((h) => h.toISOString())} consentimiento={k} control={{ citaId: c.id, nombre: `${p!.nombres} ${p!.apellidos}`, menor: e < 18 ? e : null }} /></div>);
}
