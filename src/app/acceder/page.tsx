import type { Aviso } from "@/lib/acciones";
import { Campo, Mensajes } from "@/components/comunes";
import { pedirEnlace } from "./acciones";
export const metadata = { title: "Mis citas" };
export default async function P({ searchParams }: { searchParams: Aviso }) {
  return (<div className="ancho" style={{ maxWidth: 520 }}><h1>Entra a tus citas</h1><p>Te enviamos un enlace al correo con el que reservaste. No necesitas contraseña.</p><Mensajes {...await searchParams} />
    <form action={pedirEnlace} className="pila"><Campo id="correo" rotulo="Correo"><input id="correo" name="correo" type="email" autoComplete="email" required /></Campo><div><button className="boton">Enviarme el enlace</button></div></form></div>);
}
