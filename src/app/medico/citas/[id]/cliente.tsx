"use client";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Sala } from "@/components/sala";

export function Consulta({ citaId, paciente, puede, admitir, verCelular, children }: { citaId: string; paciente: string; puede: boolean; admitir: () => Promise<void>; verCelular: () => Promise<string>; children: ReactNode }) {
  const [abierta, setAbierta] = useState(false), [cel, setCel] = useState(""), [caida, setCaida] = useState(false);
  const alCaer = useCallback((x: boolean) => setCaida(x), []);
  const celular = cel ? <a className="boton claro" href={`tel:${cel}`}>Llamar al {cel}</a> : <button className="boton claro" onClick={async () => setCel(await verCelular())}>Ver el celular</button>;
  return (<div className="consulta"><div className="pila">
    {abierta ? <Sala rol="medico" citaId={citaId} otro={paciente} salida={`/medico/citas/${citaId}`} admitir={admitir} alCaer={alCaer} />
      : <div className="caja"><h2>Videollamada</h2>{puede ? <><p>Al abrirla se encenderán tu cámara y tu micrófono. El paciente entra cuando lo admitas.</p><button className="boton" onClick={() => setAbierta(true)}>Abrir la videollamada</button></> : <p>La sala no está abierta. Se abre 30 minutos antes de la cita.</p>}</div>}
    {caida ? <div role="alert" className="alerta aviso"><p><strong>La llamada no se recupera.</strong> Llama al paciente o reprograma la cita sin otro cobro.</p><p>{celular}</p></div> : <div>{celular}</div>}
  </div><div className="pila">{children}</div></div>);
}
export function Notas({ inicial, guardar }: { inicial: string; guardar: (t: string) => Promise<boolean> }) {
  const [e, setE] = useState(""), t = useRef<ReturnType<typeof setTimeout>>(undefined), ultimo = useRef(inicial), cola = useRef<Promise<unknown>>(Promise.resolve());
  const enviar = useCallback(() => { const x = ultimo.current; cola.current = cola.current.then(() => guardar(x)).then((ok) => { if (x === ultimo.current) setE(ok ? "Guardado" : "No se guardó"); }).catch(() => setE("No se guardó. Se intentará con el siguiente cambio.")); }, [guardar]);
  useEffect(() => () => { if (t.current) { clearTimeout(t.current); enviar(); } }, [enviar]);
  return (<div className="campo"><label htmlFor="notas">Notas temporales</label><textarea id="notas" defaultValue={inicial} maxLength={20000} rows={7} onChange={(x) => { ultimo.current = x.target.value; setE("Guardando…"); clearTimeout(t.current); t.current = setTimeout(() => { t.current = undefined; enviar(); }, 800); }} /><p className="chico">Solo las ves tú. Se borran 24 horas después de cerrar: la historia clínica va en el consultorio. <span role="status">{e}</span></p></div>);
}
