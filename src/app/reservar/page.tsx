import { horariosLibres, medicoActivo } from "@/lib/agenda";
import { consentimientoVigente } from "@/lib/ajustes";
import { pesos } from "@/lib/fechas";
import { Urgencias } from "@/components/comunes";
import { FormularioReserva } from "./formulario";
export const metadata = { title: "Reservar" };
export default async function P() {
  const [m, c] = await Promise.all([medicoActivo(), consentimientoVigente()]);
  if (!m || !c || m.precioCop == null) return <div className="ancho"><h1>Reservar</h1><p className="alerta">La agenda todavía no está abierta.</p></div>;
  const libres = (await horariosLibres(m)).map((h) => h.toISOString());
  return (<div className="ancho" style={{ maxWidth: 760 }}><h1>Reservar una consulta</h1><p className="suave">{m.nombre} · {m.duracionMin} minutos · {pesos(m.precioCop)}</p><Urgencias /><FormularioReserva libres={libres} consentimiento={c} /></div>);
}
