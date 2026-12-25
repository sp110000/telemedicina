import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { salaDisponible } from "@/lib/acceso-sala";
import { citaDePaciente, exigirPaciente } from "@/lib/sesion-paciente";
import { Sala } from "@/components/sala";
export const metadata = { title: "Videollamada" };
export default async function P({ params }: { params: Promise<{ id: string }> }) {
  const s = await exigirPaciente(), { id } = await params, c = await citaDePaciente(s, id);
  if (!c || !(await salaDisponible(c))) redirect(c ? `/mi/citas/${id}` : "/mi");
  if (!c.ingresoEn) redirect(`/mi/citas/${id}/preparar`);
  const m = await db.query.medico.findFirst({ where: eq(schema.medico.id, c.medicoId) });
  return (<div className="ancho"><h1>Tu consulta</h1><Sala rol="paciente" citaId={id} otro={m!.nombre} salida={`/mi/citas/${id}`} /><p className="suave" style={{ marginTop: 16 }}>{m!.titulo}{m!.registro && ` · Registro ${m!.registro}`}. No se graba. Si es una emergencia, llama al <a href="tel:123">123</a>.</p></div>);
}
