import Link from "next/link";
import { notFound } from "next/navigation";
import { and, desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Aviso } from "@/lib/acciones";
import { salaDisponible } from "@/lib/acceso-sala";
import { bancoParaPagar } from "@/lib/ajustes";
import { descifrar } from "@/lib/cifrado";
import { atencionReal, MIN_ANTES } from "@/lib/config";
import { fechaCorta, fechaHora, hora, pesos } from "@/lib/fechas";
import { procesarTransaccion } from "@/lib/pagos";
import { citaDePaciente, exigirPaciente, suyas } from "@/lib/sesion-paciente";
import { consultarTransaccion, wompiActivo } from "@/lib/wompi";
import { EstadoCita, EstadoPago, Mensajes } from "@/components/comunes";
import { BotonConfirmar } from "@/components/confirmar";
import { Refrescar } from "@/components/refrescar";
import { pagarEnLinea, revocar, subirComprobante } from "../../acciones";
export const metadata = { title: "Tu cita" };

export default async function P({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Aviso & Promise<{ id?: string }> }) {
  const s = await exigirPaciente(), { id } = await params, q = await searchParams;
  let c = await citaDePaciente(s, id);
  if (!c) notFound();
  if (q.id && wompiActivo()) { const t = await consultarTransaccion(q.id); if (t) { await procesarTransaccion(t); c = (await citaDePaciente(s, id))!; } }
  const [pago, k, m, docs, controles, banco, sala] = await Promise.all([
    db.query.pago.findFirst({ where: eq(schema.pago.citaId, id) }), db.query.consentimiento.findFirst({ where: eq(schema.consentimiento.citaId, id) }), db.query.medico.findFirst({ where: eq(schema.medico.id, c.medicoId) }),
    db.query.documento.findMany({ where: eq(schema.documento.citaId, id), orderBy: desc(schema.documento.entregadoEn) }), db.select().from(schema.cita).where(and(suyas(s), eq(schema.cita.citaOrigenId, id))), bancoParaPagar(), salaDisponible(c)]);
  const activa = ["pendiente_pago", "confirmada", "en_curso"].includes(c.estado), abre = new Date(c.inicio.getTime() - MIN_ANTES * 60_000), pagable = c.estado === "pendiente_pago" && ["pendiente", "rechazado"].includes(pago!.estado);
  return (<div className="ancho">
    {activa && <Refrescar cada={20} />}
    <p><Link href="/mi">Mis citas</Link></p>
    <div className="fila entre"><h1>{c.citaOrigenId ? "Control" : "Consulta"} con {m!.nombre}</h1><EstadoCita e={c.estado} /></div>
    <p style={{ fontSize: 20 }}>{fechaHora(c.inicio)} <span className="suave">(hora de Colombia)</span></p><Mensajes ok={q.ok} error={q.error} />
    <div className="dos"><div className="pila">
      {["confirmada", "en_curso"].includes(c.estado) && <section className="caja"><h2>Tu consulta</h2>{sala ? <><p>La sala está abierta. Busca un lugar privado, con buena luz, y ten tu documento a la mano.</p><Link className="boton" href={`/mi/citas/${id}/preparar`}>Entrar a la consulta</Link></> : new Date() < abre ? <p>Podrás entrar desde las {hora(abre)}. Necesitas un navegador actualizado, cámara, micrófono e internet estable.</p> : <p>El tiempo de esta cita ya pasó.</p>}</section>}
      {c.estado === "pendiente_pago" && <section className="caja"><div className="fila entre"><h2>Pago</h2><EstadoPago e={pago!.estado} /></div>
        {pago!.nota && <p className="alerta aviso">{pago!.nota}</p>}
        {pago!.estado === "en_revision" ? <p>Estamos revisando tu comprobante. Tu horario está apartado.</p> : !pagable ? null : <>
          <p>Tu horario está apartado hasta las {hora(pago!.venceEn)}. Transfiere el valor exacto y sube el comprobante.</p>
          {banco && <dl className="datos" style={{ marginBottom: 16 }}><dt>Valor</dt><dd><strong>{pesos(pago!.montoCop)}</strong></dd><dt>Referencia</dt><dd><strong className="num">{pago!.referencia}</strong></dd><dt>Banco</dt><dd>{banco.banco}</dd><dt>Cuenta</dt><dd>{banco.tipoCuenta} {banco.cuenta}</dd><dt>Titular</dt><dd>{banco.titular}{banco.documentoTitular && `, ${banco.documentoTitular}`}</dd></dl>}
          {banco?.instrucciones && <p>{banco.instrucciones}</p>}
          <form action={subirComprobante.bind(null, id)} className="pila"><div className="campo"><label htmlFor="comprobante">Comprobante</label><input id="comprobante" name="comprobante" type="file" accept="image/jpeg,image/png,application/pdf" required /><p className="chico">JPG, PNG o PDF de hasta 5 MB.</p></div><div><button className="boton">Enviar comprobante</button></div></form>
          {wompiActivo() && <form action={pagarEnLinea.bind(null, id)} style={{ marginTop: 16 }}><button className="boton claro">{atencionReal() ? "Pagar en línea" : "Probar el pago en línea simulado"}</button></form>}</>}
      </section>}
      {c.estado === "vencida" && <p className="alerta aviso">La reserva venció porque no se confirmó el pago. <Link href="/reservar">Reserva otro horario</Link>.{pago!.porDevolver && " Recibimos tu pago tarde y te lo devolveremos."}</p>}
      {(c.estado === "cerrada" || docs.length > 0) && <section className="caja"><h2>Tus documentos</h2>{docs.length ? <ul className="lista">{docs.map((d) => <li key={d.id} className="fila entre"><div><strong>{descifrar(d.tituloCif, `documento:${d.id}:titulo`)}</strong><br /><span className="suave chico">{fechaCorta(d.entregadoEn)}</span></div><a className="boton claro" href={`/api/archivos/${d.archivoId}`} download>Descargar PDF</a></li>)}</ul> : <p>El médico todavía no ha entregado documentos. Te avisaremos por correo.</p>}</section>}
      {c.estado === "cerrada" && <section className="caja"><h2>Control</h2>{controles.map((x) => <p key={x.id}><Link href={`/mi/citas/${x.id}`}>{fechaHora(x.inicio)}</Link> <EstadoCita e={x.estado} /></p>)}<Link className="boton" href={`/mi/citas/${id}/control`}>Reservar un control</Link></section>}
    </div><aside className="pila">
      {c.estado !== "pendiente_pago" && <section className="caja"><h2>Pago</h2><p><EstadoPago e={pago!.estado} /></p><p>{pesos(pago!.montoCop)}<br /><span className="suave num">{pago!.referencia}</span></p>{pago!.porDevolver && c.estado !== "vencida" && <p>Tu dinero está por devolver.</p>}{pago!.nota && <p>{pago!.nota}</p>}</section>}
      <section className="caja"><h2>Consentimiento</h2><p>Versión {k!.version}. Aceptado el {fechaCorta(k!.aceptadoEn)}{k!.aceptadoPor === "representante" && " por el representante"}.</p>{k!.revocadoEn && <p>Revocado el {fechaCorta(k!.revocadoEn)}.</p>}
        <details><summary>Leer lo que acepté</summary><div className="texto-legal" tabIndex={0} role="region" aria-label="Texto aceptado">{k!.texto}{"\n\n"}{k!.textoDatos}</div></details>
        {!k!.revocadoEn && <form action={revocar.bind(null, id)} style={{ marginTop: 12 }}><BotonConfirmar pregunta={activa ? "Si revocas el consentimiento, la cita se cancela. ¿Continuar?" : "¿Revocar el consentimiento? La atención ya prestada queda en la historia clínica."}>Revocar</BotonConfirmar></form>}</section>
    </aside></div></div>);
}
