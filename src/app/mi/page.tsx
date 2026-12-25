import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { exigirPaciente, suyas } from "@/lib/sesion-paciente";
import { fechaHora } from "@/lib/fechas";
import { EstadoCita, Mensajes } from "@/components/comunes";
import type { Aviso } from "@/lib/acciones";
export const metadata = { title: "Mis citas" };
export default async function P({ searchParams }: { searchParams: Aviso }) {
  const s = await exigirPaciente();
  const cs = await db.select({ c: schema.cita, medico: schema.medico.nombre }).from(schema.cita).innerJoin(schema.medico, eq(schema.medico.id, schema.cita.medicoId)).where(suyas(s)).orderBy(desc(schema.cita.inicio));
  return (<div className="ancho" style={{ maxWidth: 760 }}><h1>Mis citas</h1><Mensajes {...await searchParams} />
    {s.soloCitaId && <p className="alerta">Ves solo la reserva que acabas de hacer. Para ver todas, <Link href="/acceder">entra con tu correo</Link>.</p>}
    {cs.length ? <ul className="lista caja">{cs.map(({ c, medico }) => <li key={c.id} className="fila entre"><div><Link href={`/mi/citas/${c.id}`}><strong>{fechaHora(c.inicio)}</strong></Link><br /><span className="suave">{medico}{c.citaOrigenId && " · Control"}</span></div><EstadoCita e={c.estado} /></li>)}</ul> : <p>Todavía no tienes citas.</p>}
    <p style={{ marginTop: 20 }}><Link className="boton" href="/reservar">Reservar una consulta</Link></p></div>);
}
