import { and, asc, eq, gt } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Aviso } from "@/lib/acciones";
import { DIAS, diaIso, fechaLarga, minutosAHora } from "@/lib/fechas";
import { exigirMedico } from "@/lib/sesion";
import { Campo, Mensajes } from "@/components/comunes";
import { agregarBloqueo, agregarFranja, guardarReglas, quitarBloqueo, quitarFranja } from "../acciones";
export const metadata = { title: "Agenda" };
export default async function P({ searchParams }: { searchParams: Aviso }) {
  const { m } = await exigirMedico();
  const [hs, bs] = await Promise.all([db.query.horario.findMany({ where: eq(schema.horario.medicoId, m.id), orderBy: [asc(schema.horario.dia), asc(schema.horario.desdeMin)] }), db.query.bloqueo.findMany({ where: and(eq(schema.bloqueo.medicoId, m.id), gt(schema.bloqueo.hasta, new Date())), orderBy: asc(schema.bloqueo.desde) })]);
  const n = (id: "duracionMin" | "entreCitasMin" | "maximoDiario" | "anticipacionHoras" | "ventanaDias", r: string) => <Campo id={id} rotulo={r}><input id={id} name={id} type="number" required min={0} defaultValue={m[id]} /></Campo>;
  return (<div className="ancho"><h1>Agenda</h1><Mensajes {...await searchParams} /><div className="dos"><div className="pila">
    <section className="caja"><h2>Horario semanal</h2>{hs.length ? <ul className="lista">{hs.map((h) => <li key={h.id} className="fila entre"><span><strong>{DIAS[h.dia]}</strong> <span className="num">{minutosAHora(h.desdeMin)} a {minutosAHora(h.hastaMin)}</span></span><form action={quitarFranja.bind(null, h.id)}><button className="boton claro" aria-label={`Quitar ${DIAS[h.dia]} ${minutosAHora(h.desdeMin)}`}>Quitar</button></form></li>)}</ul> : <p>Agrega al menos una franja para abrir la agenda.</p>}
      <h3 style={{ marginTop: 20 }}>Agregar una franja</h3><p className="suave">Para dejar un descanso, usa dos franjas: por ejemplo 08:00 a 12:00 y 14:00 a 17:00.</p>
      <form action={agregarFranja} className="pila"><div className="rejilla"><Campo id="dia" rotulo="Día"><select id="dia" name="dia" defaultValue="1">{DIAS.map((d, i) => <option key={d} value={i}>{d}</option>)}</select></Campo><Campo id="desde" rotulo="Desde"><input id="desde" name="desde" type="time" required /></Campo><Campo id="hasta" rotulo="Hasta"><input id="hasta" name="hasta" type="time" required /></Campo></div><div><button className="boton">Agregar</button></div></form></section>
    <section className="caja"><h2>Vacaciones y ausencias</h2>{bs.length > 0 && <ul className="lista">{bs.map((b) => <li key={b.id} className="fila entre"><span>{fechaLarga(b.desde)} a {fechaLarga(new Date(b.hasta.getTime() - 1))}{b.motivo && ` · ${b.motivo}`}</span><form action={quitarBloqueo.bind(null, b.id)}><button className="boton claro">Liberar</button></form></li>)}</ul>}
      <form action={agregarBloqueo} className="pila" style={{ marginTop: 12 }}><div className="rejilla"><Campo id="bdesde" rotulo="Primer día"><input id="bdesde" name="desde" type="date" min={diaIso(new Date())} required /></Campo><Campo id="bhasta" rotulo="Último día"><input id="bhasta" name="hasta" type="date" min={diaIso(new Date())} required /></Campo><Campo id="bmotivo" rotulo="Nota (opcional)"><input id="bmotivo" name="motivo" maxLength={80} /></Campo></div><div><button className="boton">Bloquear fechas</button></div></form></section>
  </div><section className="caja"><h2>Reglas</h2><form action={guardarReglas} className="pila">{n("duracionMin", "Duración de la cita (minutos)")}{n("entreCitasMin", "Tiempo entre citas (minutos)")}{n("maximoDiario", "Máximo de citas por día")}{n("anticipacionHoras", "Anticipación mínima para reservar (horas)")}{n("ventanaDias", "Cuántos días se ven")}<div><button className="boton">Guardar</button></div></form></section></div></div>);
}
