import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Aviso } from "@/lib/acciones";
import { fechaCorta, pesos } from "@/lib/fechas";
import { exigirAdmin } from "@/lib/sesion";
import { EstadoPago, Mensajes } from "@/components/comunes";
import { BotonConfirmar } from "@/components/confirmar";
import { Refrescar } from "@/components/refrescar";
import { resolverPago } from "./acciones";
export const metadata = { title: "Pagos" };
export default async function P({ searchParams }: { searchParams: Aviso }) {
  await exigirAdmin();
  const fs = await db.select({ p: schema.pago, inicio: schema.cita.inicio, n: schema.paciente.nombres, a: schema.paciente.apellidos }).from(schema.pago).innerJoin(schema.cita, eq(schema.cita.id, schema.pago.citaId)).innerJoin(schema.paciente, eq(schema.paciente.id, schema.cita.pacienteId)).orderBy(desc(schema.pago.actualizadoEn)).limit(200);
  const abiertos = fs.filter((f) => f.p.estado === "en_revision" || f.p.porDevolver), resto = fs.filter((f) => !abiertos.includes(f));
  return (<div className="ancho"><Refrescar cada={20} /><h1>Pagos</h1><Mensajes {...await searchParams} />
    <h2>Por resolver</h2>{abiertos.length ? <div className="pila">{abiertos.map(({ p, inicio, n, a }) => <section key={p.id} className="caja" aria-label={`Pago ${p.referencia}`}><div className="fila entre"><h3>{n} {a}</h3><EstadoPago e={p.estado} /></div>
      <dl className="datos"><dt>Valor</dt><dd><strong>{pesos(p.montoCop)}</strong></dd><dt>Referencia</dt><dd className="num">{p.referencia}</dd><dt>Cita</dt><dd>{fechaCorta(inicio)}</dd></dl>
      <form action={resolverPago.bind(null, p.citaId)} className="pila" style={{ marginTop: 16 }}>{p.comprobanteArchivoId && <div><a className="boton claro" href={`/api/archivos/${p.comprobanteArchivoId}`} download>Descargar comprobante</a></div>}
        {p.porDevolver && <p className="alerta aviso">La cita ya no está activa: hay que devolver este dinero.</p>}
        <div className="campo"><label htmlFor={`n-${p.id}`}>Nota para el paciente</label><input id={`n-${p.id}`} name="nota" maxLength={300} /></div>
        <div className="fila">{p.porDevolver ? <BotonDevolver /> : <><button className="boton" name="nuevo" value="aprobado">Aprobar</button><button className="boton peligro" name="nuevo" value="rechazado">Rechazar</button></>}</div></form></section>)}</div> : <p className="suave">No hay pagos por resolver.</p>}
    <h2 className="seccion">Historial</h2><div className="tabla" tabIndex={0} role="region" aria-label="Historial de pagos"><table><thead><tr><th>Paciente</th><th>Cita</th><th>Referencia</th><th>Valor</th><th>Estado</th></tr></thead><tbody>{resto.map(({ p, inicio, n, a }) => <tr key={p.id}><td>{n} {a}</td><td>{fechaCorta(inicio)}</td><td className="num">{p.referencia}</td><td className="num">{pesos(p.montoCop)}</td><td><EstadoPago e={p.estado} />{p.estado === "aprobado" && p.montoCop > 0 && <details><summary>Devolver</summary><form action={resolverPago.bind(null, p.citaId)} className="pila"><input name="nota" aria-label="Motivo de la devolución" placeholder="Motivo" maxLength={300} required minLength={5} /><input type="hidden" name="nuevo" value="devuelto" /><BotonConfirmar pregunta="Si la cita sigue activa, se cancela. ¿Registrar la devolución?">Registrar devolución</BotonConfirmar></form></details>}</td></tr>)}</tbody></table></div></div>);
}
const BotonDevolver = () => <button className="boton" name="nuevo" value="devuelto">Ya lo devolví</button>;
