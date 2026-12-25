import { desc } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Aviso } from "@/lib/acciones";
import { fechaCorta } from "@/lib/fechas";
import { exigirMedico } from "@/lib/sesion";
import { Campo, Mensajes } from "@/components/comunes";
import { publicarConsentimiento } from "../acciones";
export const metadata = { title: "Consentimiento" };
export default async function P({ searchParams }: { searchParams: Aviso }) {
  await exigirMedico();
  const vs = await db.query.consentimientoVersion.findMany({ orderBy: desc(schema.consentimientoVersion.creadoEn) }), v = vs.find((x) => x.vigente);
  return (<div className="ancho" style={{ maxWidth: 860 }}><h1>Consentimiento</h1><p>Cada paciente guarda copia exacta de lo que aceptó. Para cambiar el texto, publica una versión nueva.</p><Mensajes {...await searchParams} />
    {v?.borrador && <p className="alerta aviso">La versión vigente es un borrador. Con la atención real encendida no deja reservar hasta que publiques una aprobada.</p>}
    <form action={publicarConsentimiento} className="caja pila"><Campo id="version" rotulo="Nombre de la versión nueva"><input id="version" name="version" required maxLength={30} placeholder="v1" /></Campo><Campo id="texto" rotulo="Consentimiento informado"><textarea id="texto" name="texto" rows={18} required defaultValue={v?.texto} /></Campo><Campo id="textoDatos" rotulo="Autorización de datos personales"><textarea id="textoDatos" name="textoDatos" rows={10} required defaultValue={v?.textoDatos} /></Campo>
      <label className="marcar"><input type="checkbox" name="aprobado" value="si" /><span>Lo revisé y lo apruebo para pacientes reales. Sin esta marca se publica como borrador.</span></label><div><button className="boton">Publicar versión</button></div></form>
    <h2 className="seccion">Versiones</h2><ul className="lista">{vs.map((x) => <li key={x.version}>{x.version} · {fechaCorta(x.creadoEn)}{x.borrador && " · Borrador"}{x.vigente && " · Vigente"}</li>)}</ul></div>);
}
