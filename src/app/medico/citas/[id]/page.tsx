import Link from "next/link";
import { notFound } from "next/navigation";
import { and, desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Aviso } from "@/lib/acciones";
import { auditar } from "@/lib/auditoria";
import { salaDisponible } from "@/lib/acceso-sala";
import { horariosLibres } from "@/lib/agenda";
import { descifrar } from "@/lib/cifrado";
import { fechaCorta, fechaHora } from "@/lib/fechas";
import { datosPaciente } from "@/lib/reservas";
import { exigirMedico } from "@/lib/sesion";
import { EstadoCita, Mensajes } from "@/components/comunes";
import { BotonConfirmar } from "@/components/confirmar";
import { Horarios } from "@/components/horarios";
import { admitir, cambiarHora, cerrar, entregar, guardarNotas, verCelular, verificarIdentidad } from "../../acciones";
import { Consulta, Notas } from "./cliente";
export const metadata = { title: "Consulta" };
const enlaceConsultorio = "https://www.historiasclinicas.net/";

export default async function P({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Aviso }) {
  const { m, actor } = await exigirMedico(), { id } = await params;
  const [f] = await db.select({ c: schema.cita, p: schema.paciente, k: schema.consentimiento }).from(schema.cita).innerJoin(schema.paciente, eq(schema.paciente.id, schema.cita.pacienteId)).innerJoin(schema.consentimiento, eq(schema.consentimiento.citaId, schema.cita.id)).where(and(eq(schema.cita.id, id), eq(schema.cita.medicoId, m.id)));
  if (!f) notFound();
  const { c, k } = f, p = datosPaciente(f.p), d = (v: string | null, n: string) => (v ? descifrar(v, `cita:${id}:${n}`) : "");
  await auditar(actor, "cita.ver", "cita", id);
  const reprogramable = ["confirmada", "en_curso", "no_asistio"].includes(c.estado);
  const [docs, libres, puede] = await Promise.all([db.query.documento.findMany({ where: eq(schema.documento.citaId, id), orderBy: desc(schema.documento.entregadoEn) }), reprogramable ? horariosLibres({ ...m, anticipacionHoras: 0 }, undefined, id) : [], salaDisponible(c)]);
  return (<div className="ancho amplio"><p><Link href="/medico">Consultas</Link></p><div className="fila entre"><h1>{p.nombre}</h1><EstadoCita e={c.estado} /></div><p className="suave">{fechaHora(c.inicio)}{c.citaOrigenId && <> · Control de <Link href={`/medico/citas/${c.citaOrigenId}`}>esta consulta</Link></>}</p><Mensajes {...await searchParams} />
    <Consulta key={c.inicio.toISOString() + c.estado.replace("en_curso", "confirmada")} citaId={id} paciente={p.nombre} puede={puede} admitir={admitir.bind(null, id)} verCelular={verCelular.bind(null, id)}>
      <section className="caja"><h2>Datos</h2><dl className="datos"><dt>Edad</dt><dd>{p.edad} años</dd><dt>Documento</dt><dd>{p.tipoDocumento} {p.documento}</dd><dt>Motivo</dt><dd style={{ whiteSpace: "pre-wrap" }}>{d(c.motivoCif, "motivo")}</dd>
        {c.representante && <><dt>Representante</dt><dd>{c.representante.nombre} ({c.representante.parentesco.toLowerCase()}), {c.representante.tipoDocumento} {descifrar(c.representante.documentoCif, `cita:${id}:representante`)}</dd><dt>Asentimiento</dt><dd>{k.asentimiento === "si" ? "El menor está de acuerdo" : "Por su edad no puede comprender"}</dd></>}
        {c.ubicacionCif && <><dt>Está en</dt><dd>{d(c.ubicacionCif, "ubicacion")}</dd><dt>Emergencia</dt><dd>{d(c.emergenciaCif, "emergencia")}</dd></>}
        <dt>Consentimiento</dt><dd>{k.version}, {fechaCorta(k.aceptadoEn)}{k.revocadoEn && <strong> · Revocado</strong>}</dd></dl>
        <div className="fila" style={{ marginTop: 16 }}>{c.identidadVerificadaEn ? <span className="etiqueta ok">Identidad verificada</span> : ["confirmada", "en_curso"].includes(c.estado) && <form action={verificarIdentidad.bind(null, id)}><button className="boton claro">Vi su documento</button></form>}<a className="boton claro" href={`/api/citas/${id}/paciente`} download>Datos para el consultorio</a></div></section>
      {(!c.cerradaEn || c.cerradaEn.getTime() > Date.now() - 86_400_000) && <section className="caja"><Notas inicial={d(c.notasCif, "notas")} guardar={guardarNotas.bind(null, id)} /></section>}
      <section className="caja"><h2>Documentos</h2>{docs.length > 0 && <ul className="lista" style={{ marginBottom: 16 }}>{docs.map((x) => <li key={x.id} className="fila entre"><span>{descifrar(x.tituloCif, `documento:${x.id}:titulo`)}<br /><span className="suave chico">Entregado el {fechaCorta(x.entregadoEn)}</span></span><a href={`/api/archivos/${x.archivoId}`} download>Descargar</a></li>)}</ul>}
        {c.admitidoEn ? <form action={entregar.bind(null, id)} className="pila"><p className="suave" style={{ margin: 0 }}>Hazlos y fírmalos en <a href={enlaceConsultorio} target="_blank" rel="noreferrer">tu consultorio</a>, y sube aquí el PDF.</p><div className="campo"><label htmlFor="titulo">Nombre del documento</label><input id="titulo" name="titulo" list="tipos" required minLength={3} maxLength={120} /><datalist id="tipos">{["Resumen de la consulta", "Fórmula médica", "Orden de exámenes", "Incapacidad", "Recomendaciones", "Remisión"].map((x) => <option key={x} value={x} />)}</datalist></div><div className="campo"><label htmlFor="archivo">PDF</label><input id="archivo" name="archivo" type="file" accept="application/pdf" required /></div><div><button className="boton">Entregar al paciente</button></div></form> : <p className="suave">Se entregan desde que empieza la consulta.</p>}</section>
      {c.estado === "en_curso" && <section className="caja"><h2>Cerrar la consulta</h2>{!c.identidadVerificadaEn && <p className="alerta aviso">Falta marcar que viste el documento del paciente.</p>}<p>La sala se cierra para los dos. Después puedes seguir entregando documentos.</p><form action={cerrar.bind(null, id)}><BotonConfirmar clase="boton" pregunta="¿Cerrar la consulta?">Cerrar la consulta</BotonConfirmar></form></section>}
      {reprogramable && <details className="caja"><summary><strong>Reprogramar sin otro cobro</strong></summary><form action={cambiarHora.bind(null, id)} className="pila" style={{ marginTop: 16 }}><Horarios libres={libres.map((h) => h.toISOString())} /><div><button className="boton" disabled={!libres.length}>Cambiar el horario</button></div></form></details>}
    </Consulta></div>);
}
