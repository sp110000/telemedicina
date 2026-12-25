import Link from "next/link";
import { and, asc, eq, gte, inArray, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { exigirMedico } from "@/lib/sesion";
import { enEspera } from "@/lib/sala";
import { atencionReal } from "@/lib/config";
import { faltaParaAtencionReal } from "@/lib/ajustes";
import { deBogota, diaIso, fechaHora, hora } from "@/lib/fechas";
import { EstadoCita } from "@/components/comunes";
import { Refrescar } from "@/components/refrescar";
export const metadata = { title: "Consultas" };
export default async function P() {
  const { m } = await exigirMedico(), hoy = diaIso(new Date()), desde = deBogota(hoy), mes = new Date(Date.now() - 30 * 86_400_000);
  const base = () => db.select({ c: schema.cita, n: schema.paciente.nombres, a: schema.paciente.apellidos }).from(schema.cita).innerJoin(schema.paciente, eq(schema.paciente.id, schema.cita.pacienteId));
  const [citas, faltan, falta] = await Promise.all([
    base().where(and(eq(schema.cita.medicoId, m.id), gte(schema.cita.inicio, desde), inArray(schema.cita.estado, ["confirmada", "en_curso", "cerrada", "pendiente_pago"]))).orderBy(asc(schema.cita.inicio)).limit(200),
    base().leftJoin(schema.documento, eq(schema.documento.citaId, schema.cita.id)).where(and(eq(schema.cita.medicoId, m.id), eq(schema.cita.estado, "cerrada"), gte(schema.cita.cerradaEn, mes), isNull(schema.documento.id))).orderBy(asc(schema.cita.inicio)),
    faltaParaAtencionReal(m)]);
  type F = (typeof citas)[number];
  const lista = (t: string, fs: F[], vacio: string, larga = false) => <section className="caja"><h2>{t}</h2>{fs.length ? <ul className="lista">{fs.map(({ c, n, a }) => <li key={c.id} className="fila entre"><div><Link href={`/medico/citas/${c.id}`}><strong>{n} {a}</strong></Link><br /><span className="suave num">{larga ? fechaHora(c.inicio) : hora(c.inicio)}{c.citaOrigenId && " · Control"}</span></div><EstadoCita e={c.estado} /></li>)}</ul> : <p className="suave">{vacio}</p>}</section>;
  const deHoy = citas.filter((x) => diaIso(x.c.inicio) === hoy), espera = citas.filter((x) => enEspera(x.c.id));
  return (<div className="ancho"><Refrescar cada={8} /><h1>Consultas</h1>
    {falta.length > 0 && <p className="alerta aviso">{atencionReal() ? "La agenda está cerrada. Falta" : "Para atender de verdad falta"}: {falta.join(", ")}.</p>}
    <div className="dos"><div className="pila">{espera.length > 0 && lista("En espera", espera, "")}{lista("Hoy", deHoy, "No tienes consultas hoy.")}{lista("Próximas", citas.filter((x) => diaIso(x.c.inicio) > hoy), "No hay más consultas reservadas.", true)}</div>{lista("Documentos por entregar", faltan, "Estás al día.", true)}</div></div>);
}
