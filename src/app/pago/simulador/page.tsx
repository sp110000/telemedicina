import { and, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db, schema } from "@/db";
import { exigirPaciente, suyas } from "@/lib/sesion-paciente";
import { modoPago, wompiActivo } from "@/lib/wompi";
import { pesos } from "@/lib/fechas";
import { simularPago } from "@/app/mi/acciones";
export const metadata = { title: "Pasarela simulada" };
export default async function P({ searchParams }: { searchParams: Promise<{ referencia?: string }> }) {
  if (!wompiActivo() || modoPago() !== "simulado") notFound();
  const s = await exigirPaciente(), { referencia = "" } = await searchParams;
  const [x] = await db.select({ p: schema.pago }).from(schema.pago).innerJoin(schema.cita, eq(schema.cita.id, schema.pago.citaId)).where(and(eq(schema.pago.referencia, referencia), suyas(s)));
  if (!x) notFound();
  return (<div className="ancho" style={{ maxWidth: 520 }}><h1>Pasarela simulada</h1><p>No se mueve dinero.</p><p><strong>{pesos(x.p.montoCop)}</strong> · {x.p.referencia}</p><form className="fila" action={simularPago.bind(null, x.p.citaId)}><button className="boton" name="r" value="si">Aprobar el pago</button><button className="boton claro" name="r" value="no">Rechazar el pago</button></form></div>);
}
