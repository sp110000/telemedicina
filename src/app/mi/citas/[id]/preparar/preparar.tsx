"use client";
import { useEffect, useRef, useState } from "react";
import { abrirMedios, mensajeMedios, type Medios } from "@/components/medios";
import { Campo } from "@/components/comunes-cliente";

/** Pide un candidato «relay»: si llega, la videollamada funciona aun detrás de redes cerradas. */
async function probarRed(ice: RTCIceServer[]) {
  if (!ice.length) return false;
  const pc = new RTCPeerConnection({ iceServers: ice, iceTransportPolicy: "relay" });
  try {
    return await new Promise<boolean>((si) => {
      const t = setTimeout(() => si(false), 8000);
      pc.onicecandidate = (e) => { if (e.candidate?.type === "relay") { clearTimeout(t); si(true); } };
      pc.createDataChannel("prueba"); void pc.createOffer().then((o) => pc.setLocalDescription(o));
    });
  } finally { pc.close(); }
}
export function Preparar({ entrar, ice, menor }: { entrar: (f: FormData) => Promise<void>; ice: () => Promise<RTCIceServer[]>; menor: boolean }) {
  const [estado, setEstado] = useState<"" | "va" | "ok">(""), [error, setError] = useState(""), [aviso, setAviso] = useState(""), [nivel, setNivel] = useState(0), [oido, setOido] = useState(false), [red, setRed] = useState<"" | "va" | "ok" | "mal">("");
  const video = useRef<HTMLVideoElement>(null), medios = useRef<Medios | null>(null), fin = useRef<() => void>(undefined);
  useEffect(() => () => { fin.current?.(); medios.current?.audio?.stop(); medios.current?.video?.stop(); }, []);
  async function probar() {
    fin.current?.(); medios.current?.audio?.stop(); medios.current?.video?.stop();
    setEstado("va"); setError(""); setRed("va");
    void ice().then(probarRed).catch(() => false).then((x) => setRed(x ? "ok" : "mal"));
    try {
      const m = await abrirMedios();
      medios.current = m; setAviso(m.aviso ?? "");
      if (video.current) video.current.srcObject = m.video ? new MediaStream([m.video]) : null;
      const ctx = new AudioContext(), an = ctx.createAnalyser(), b = new Uint8Array(512);
      ctx.createMediaStreamSource(new MediaStream([m.audio!])).connect(an);
      const t = setInterval(() => { an.getByteTimeDomainData(b); const x = Math.min(100, Math.max(...b.map((y) => Math.abs(y - 128))) * 2.5); setNivel(x); if (x > 12) setOido(true); }, 120);
      fin.current = () => { clearInterval(t); void ctx.close(); };
      setEstado("ok");
    } catch (e) { setEstado(""); setError(mensajeMedios(e)); }
  }
  return (<form action={entrar} className="dos">
    <section className="pila prueba"><h2>Prueba tu equipo</h2>
      <video ref={video} autoPlay playsInline muted className="espejo" aria-label="Tu cámara" />
      {error && <p role="alert" className="alerta mal">{error}</p>}{aviso && <p className="alerta aviso">{aviso}</p>}
      {estado === "ok" && <div><p id="mic">{oido ? "Tu micrófono funciona." : "Di algo para probar el micrófono."}</p><div className="medidor" aria-hidden="true"><i style={{ width: `${nivel}%` }} /></div></div>}
      <p role="status">{red === "va" && "Probando la conexión…"}{red === "ok" && "Tu conexión sirve para la videollamada."}{red === "mal" && "No pudimos comprobar la conexión. Puedes entrar; si falla, prueba con otra red o con datos móviles."}</p>
      <div><button type="button" className={estado === "ok" ? "boton claro" : "boton"} disabled={estado === "va"} onClick={probar}>{estado === "ok" ? "Probar de nuevo" : estado === "va" ? "Abriendo…" : "Probar cámara y micrófono"}</button></div>
    </section>
    <section className="pila"><h2>¿Dónde estás ahora?</h2><p className="suave" style={{ margin: 0 }}>Lo usamos si hay que enviar ayuda durante la consulta.</p>
      <Campo id="direccion" rotulo="Dirección actual"><input id="direccion" name="direccion" required minLength={5} maxLength={160} autoComplete="street-address" /></Campo>
      <Campo id="ciudad" rotulo="Ciudad o municipio"><input id="ciudad" name="ciudad" required minLength={2} maxLength={80} autoComplete="address-level2" /></Campo>
      <h2>Contacto de emergencia</h2>
      <Campo id="contactoNombre" rotulo="Nombre"><input id="contactoNombre" name="contactoNombre" required minLength={3} maxLength={100} /></Campo>
      <Campo id="contactoCelular" rotulo="Celular"><input id="contactoCelular" name="contactoCelular" type="tel" required maxLength={20} /></Campo>
      {menor && <p className="alerta aviso">Quien autorizó la consulta debe acompañar al menor durante toda la llamada.</p>}
      <label className="marcar"><input type="checkbox" name="urgencia" value="si" required /><span>No tengo una emergencia. Si aparece dolor en el pecho, dificultad para respirar, desmayo o sangrado abundante, llamaré al 123.</span></label>
      <div><button className="boton" disabled={estado !== "ok"}>Entrar a la sala de espera</button></div>{estado !== "ok" && <p className="suave chico">Primero prueba tu cámara y tu micrófono.</p>}
    </section></form>);
}
