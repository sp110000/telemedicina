import type { Aviso } from "@/lib/acciones";
import { exigirMedico } from "@/lib/sesion";
import { Campo, Mensajes } from "@/components/comunes";
import { guardarPerfil } from "../acciones";
export const metadata = { title: "Perfil" };
export default async function P({ searchParams }: { searchParams: Aviso }) {
  const { m } = await exigirMedico();
  const t = (id: "nombre" | "titulo" | "registro" | "idiomas", r: string, max: number, ayuda?: string) => <Campo id={id} rotulo={r} ayuda={ayuda}><input id={id} name={id} defaultValue={m[id]} maxLength={max} required={id === "nombre"} /></Campo>;
  const p = (id: "precioCop" | "precioControlCop", r: string, ayuda: string) => <Campo id={id} rotulo={r} ayuda={ayuda}><input id={id} name={id} inputMode="numeric" defaultValue={m[id] ?? ""} /></Campo>;
  return (<div className="ancho" style={{ maxWidth: 760 }}><h1>Perfil público</h1><p>Lo que dejes vacío no aparece en la página.</p><Mensajes {...await searchParams} /><form action={guardarPerfil} className="pila caja">
    {m.fotoArchivoId && <img src={`/api/medicos/${m.slug}/foto?v=${m.fotoArchivoId.slice(0, 8)}`} alt="Tu foto actual" width={112} height={112} style={{ objectFit: "cover", borderRadius: 20 }} />}
    <Campo id="foto" rotulo="Foto" ayuda="JPG o PNG de hasta 3 MB."><input id="foto" name="foto" type="file" accept="image/jpeg,image/png" /></Campo>
    {t("nombre", "Nombre", 120)}{t("titulo", "Título", 120)}{t("registro", "Registro médico", 60)}{t("idiomas", "Idiomas", 120)}
    <Campo id="biografia" rotulo="Biografía"><textarea id="biografia" name="biografia" defaultValue={m.biografia} maxLength={1500} /></Campo>
    {p("precioCop", "Precio de la consulta (COP)", "Sin precio, la agenda queda cerrada.")}{p("precioControlCop", "Precio del control (COP)", "Vacío: igual a la consulta. Cero: el control queda confirmado sin cobro.")}
    <label className="marcar"><input type="checkbox" name="activo" value="si" defaultChecked={m.activo} /><span>Mostrar mi perfil y recibir reservas</span></label><div><button className="boton">Guardar</button></div></form></div>);
}
