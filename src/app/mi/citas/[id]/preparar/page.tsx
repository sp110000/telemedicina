import { redirect } from "next/navigation";
import { salaDisponible } from "@/lib/acceso-sala";
import type { Aviso } from "@/lib/acciones";
import { citaDePaciente, exigirPaciente } from "@/lib/sesion-paciente";
import { Mensajes, Urgencias } from "@/components/comunes";
import { ingresar, iceDePrueba } from "../../../acciones";
import { Preparar } from "./preparar";
export const metadata = { title: "Antes de entrar" };
export default async function P({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Aviso }) {
  const s = await exigirPaciente(), { id } = await params, c = await citaDePaciente(s, id);
  if (!c || !(await salaDisponible(c))) redirect(c ? `/mi/citas/${id}` : "/mi");
  return (<div className="ancho"><h1>Antes de entrar</h1><Urgencias /><Mensajes {...await searchParams} /><Preparar entrar={ingresar.bind(null, id)} ice={iceDePrueba.bind(null, id)} menor={!!c.representante} /></div>);
}
