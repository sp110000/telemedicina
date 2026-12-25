import { consentimientoVigente } from "@/lib/ajustes";
export const metadata = { title: "Consentimiento y datos" };
export default async function P() {
  const c = await consentimientoVigente();
  return (<div className="ancho pila"><h1>Consentimiento y datos personales</h1>{c ? <><p className="suave">Versión {c.version}{c.borrador && ", borrador en revisión"}</p><div className="caja" style={{ whiteSpace: "pre-wrap" }}>{c.texto}</div><h2>Autorización de datos personales</h2><div className="caja" style={{ whiteSpace: "pre-wrap" }}>{c.textoDatos}</div></> : <p>Todavía no hay un texto publicado.</p>}</div>);
}
