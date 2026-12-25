import type { Aviso } from "@/lib/acciones";
import { leerBanco, type Banco } from "@/lib/ajustes";
import { atencionReal } from "@/lib/config";
import { exigirAdmin } from "@/lib/sesion";
import { Campo, Mensajes } from "@/components/comunes";
import { cambiarBanco } from "../acciones";
export const metadata = { title: "Cuenta bancaria" };
export default async function P({ searchParams }: { searchParams: Aviso }) {
  await exigirAdmin();
  const b = await leerBanco(), t = (id: keyof Banco, r: string, req = true) => <Campo id={id} rotulo={r}><input id={id} name={id} defaultValue={b?.[id]} required={req} autoComplete="off" /></Campo>;
  return (<div className="ancho" style={{ maxWidth: 640 }}><h1>Cuenta bancaria</h1><p>Es la cuenta a la que transfieren los pacientes.</p><Mensajes {...await searchParams} />{!atencionReal() && <p className="alerta aviso">En demostración los pacientes ven una cuenta ficticia, aunque guardes aquí la real.</p>}<form action={cambiarBanco} className="caja pila">{t("banco", "Banco")}{t("tipoCuenta", "Tipo de cuenta")}{t("cuenta", "Número de cuenta o llave")}{t("titular", "Titular")}{t("documentoTitular", "Documento del titular", false)}{t("instrucciones", "Instrucciones (opcional)", false)}<div><button className="boton">Guardar</button></div></form></div>);
}
