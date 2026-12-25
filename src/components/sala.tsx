"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Llamada, type Rol, type Vista } from "./llamada";
import { abrirMedios, mensajeMedios, pedirAudio, pedirVideo, type Medios } from "./medios";

const reloj = (ms: number) => { const s = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(s / 3600); return `${h ? `${h}:` : ""}${String(Math.floor((s % 3600) / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`; };
const CALIDAD = { "": "Midiendo", buena: "Buena conexión", regular: "Conexión regular", mala: "Conexión mala" };
const FIN: Record<string, string> = { cerrada: "La consulta terminó.", cancelada: "La cita se canceló.", reprogramada: "La cita cambió de horario." };
const guardada = (k: string) => { try { return sessionStorage.getItem(k) || undefined; } catch { return undefined; } };
const guardar = (k: string, v: string) => { try { sessionStorage.setItem(k, v); } catch { /* modo privado */ } };

export function Sala({ rol, citaId, otro, salida, admitir, alCaer }: { rol: Rol; citaId: string; otro: string; salida: string; admitir?: () => Promise<void>; /** El médico ve el celular si la llamada no se recupera. */ alCaer?: (caida: boolean) => void }) {
  const [v, setV] = useState<Vista | null>(null), [error, setError] = useState(""), [aviso, setAviso] = useState(""), [vuelta, setVuelta] = useState(0);
  const [mic, setMic] = useState(true), [cam, setCam] = useState(true), [soloAudio, setSolo] = useState(false), [bajo, setBajo] = useState(false);
  const [chat, setChat] = useState<{ yo: boolean; t: string }[]>([]), [verChat, setVerChat] = useState(false), [nuevos, setNuevos] = useState(0), [verDisp, setVerDisp] = useState(false);
  const [disp, setDisp] = useState<MediaDeviceInfo[]>([]), [mudo, setMudo] = useState(false), [ahora, setAhora] = useState(0), [cara, setCara] = useState<"user" | "environment">("user"), [admitiendo, setAdmitiendo] = useState(false);
  const ll = useRef<Llamada | null>(null), m = useRef<Medios>({ audio: null, video: null }), remoto = useRef<HTMLVideoElement>(null), propio = useRef<HTMLVideoElement>(null), caja = useRef<HTMLDivElement>(null), abierto = useRef(false), fin = useRef<HTMLOListElement>(null);

  const pintar = useCallback(() => { if (propio.current) propio.current.srcObject = m.current.video ? new MediaStream([m.current.video]) : null; }, []);
  const sonar = useCallback(() => { const e = remoto.current; if (e) e.play().then(() => setMudo(false)).catch((x) => { if (x?.name === "NotAllowedError") setMudo(true); }); }, []);

  useEffect(() => {
    let vivo = true, l: Llamada | null = null, candado: { release: () => Promise<void> } | null = null;
    setError("");
    const pantalla = async () => { try { if (document.visibilityState === "visible") candado = await navigator.wakeLock.request("screen"); } catch { /* no disponible */ } };
    (async () => {
      try {
        const x = await abrirMedios();
        if (!vivo) { x.audio?.stop(); x.video?.stop(); return; }
        // Recupera lo elegido en la prueba previa.
        const idMic = guardada("mic"), idCam = guardada("cam");
        if (idMic && x.audio && x.audio.getSettings().deviceId !== idMic) { const t = await pedirAudio(idMic).catch(() => null); if (t) { x.audio.stop(); x.audio = t; } }
        if (idCam && x.video && x.video.getSettings().deviceId !== idCam) { x.video.stop(); x.video = await pedirVideo({ id: idCam }).catch(() => pedirVideo().catch(() => null)); }
        if (!vivo) { x.audio?.stop(); x.video?.stop(); return; }
        m.current = { audio: x.audio, video: x.video }; setAviso(x.aviso ?? ""); setCam(!!x.video); setMic(true); pintar();
        l = new Llamada(rol, citaId, m.current, (y) => { setV(y); }, (t) => { setChat((c) => [...c, { yo: false, t }]); if (!abierto.current) setNuevos((n) => n + 1); });
        l.modo.cam = !!x.video; ll.current = l;
        if (remoto.current) remoto.current.srcObject = l.remoto;
        l.remoto.addEventListener("addtrack", sonar);
        l.empezar(); void pantalla(); document.addEventListener("visibilitychange", pantalla);
        setDisp(await navigator.mediaDevices.enumerateDevices());
      } catch (e) { if (vivo) setError(mensajeMedios(e)); }
    })();
    const t = setInterval(() => setAhora(Date.now()), 1000);
    return () => { vivo = false; clearInterval(t); l?.terminar(); ll.current = null; m.current.audio?.stop(); m.current.video?.stop(); m.current = { audio: null, video: null }; document.removeEventListener("visibilitychange", pantalla); void candado?.release(); };
  }, [rol, citaId, vuelta, pintar, sonar]);

  const fase = v?.fase ?? "conectando", caida = fase === "reconectando" && !!v?.caidaDesde && ahora - v.caidaDesde > 15_000;
  useEffect(() => { alCaer?.(caida); }, [caida, alCaer]);
  useEffect(() => { if (fase === "conectada") sonar(); if (["fin", "otra_pestana"].includes(fase)) { m.current.audio?.stop(); m.current.video?.stop(); pintar(); } if (fase === "fin" && rol === "paciente") { const t = setTimeout(() => window.location.assign(salida), 2500); return () => clearTimeout(t); } }, [fase, rol, salida, sonar, pintar]);
  useEffect(() => { fin.current?.scrollTo({ top: 1e6 }); }, [chat]);

  const alternarMic = () => { const x = !mic; if (m.current.audio) m.current.audio.enabled = x; setMic(x); void ll.current?.cambiarModo({ mic: x }); };
  const ponerVideo = async (t: MediaStreamTrack | null) => { m.current.video?.stop(); m.current.video = t; pintar(); await ll.current?.cambiarPista("video", t); setCam(!!t); await ll.current?.cambiarModo({ cam: !!t }); };
  // Apagar la cámara suelta el dispositivo: la luz también se apaga.
  const alternarCam = async () => { if (cam) return ponerVideo(null); try { await ponerVideo(await pedirVideo({ id: guardada("cam"), cara })); if (soloAudio) { setSolo(false); void ll.current?.cambiarModo({ soloAudio: false }); } setAviso(""); } catch (e) { setAviso(mensajeMedios(e)); } };
  const alternarSolo = async () => { const x = !soloAudio; setSolo(x); await ll.current?.cambiarModo({ soloAudio: x }); if (x && cam) await ponerVideo(null); };
  const alternarBajo = () => { const x = !bajo; setBajo(x); void ll.current?.cambiarModo({ bajo: x }); };
  const girar = async () => { const c = cara === "user" ? "environment" : "user"; m.current.video?.stop(); try { const t = await pedirVideo({ cara: c }); setCara(c); guardar("cam", ""); await ponerVideo(t); } catch (e) { setAviso(mensajeMedios(e)); await ponerVideo(await pedirVideo({ cara }).catch(() => null)); } };
  const elegir = async (k: "mic" | "cam" | "salida", id: string) => {
    try {
      if (k === "salida") return void (await (remoto.current as HTMLVideoElement & { setSinkId?: (x: string) => Promise<void> }).setSinkId?.(id));
      if (k === "cam") { m.current.video?.stop(); await ponerVideo(await pedirVideo({ id })); }
      else { const t = await pedirAudio(id); m.current.audio?.stop(); t.enabled = mic; m.current.audio = t; await ll.current?.cambiarPista("audio", t); }
      guardar(k, id);
    } catch (e) { setAviso(mensajeMedios(e)); }
  };
  const pantallaCompleta = () => { const c = caja.current, r = remoto.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null; if (document.fullscreenElement) void document.exitFullscreen(); else if (c?.requestFullscreen) void c.requestFullscreen(); else r?.webkitEnterFullscreen?.(); };
  const lista = (k: MediaDeviceKind) => disp.filter((d) => d.kind === k && d.deviceId);
  const camaras = lista("videoinput");

  if (error) return <div className="caja"><p role="alert" className="alerta mal">{error}</p><button className="boton" onClick={() => setVuelta((x) => x + 1)}>Volver a intentar</button></div>;
  const enLlamada = fase === "conectada" || !!v?.desde;
  return (<section className="sala" ref={caja} aria-label="Videollamada" data-fase={fase}>
    <div className="barra-sala"><strong>{otro}</strong><span className="fila">{v?.desde && fase !== "fin" ? <span className="num" role="timer" aria-label="Duración">{reloj(ahora - v.desde)}</span> : null}{fase === "conectada" && <span className={`calidad ${v!.calidad}`}><i />{CALIDAD[v!.calidad]}</span>}</span></div>
    <div className="escenario">
      <video ref={remoto} className="remoto" autoPlay playsInline aria-label={`Video de ${otro}`} />
      {fase !== "conectada" && <div className="mensaje" role="status">
        {fase === "conectando" && <p>Conectando…</p>}
        {fase === "espera" && <><h2>{rol === "paciente" ? (v?.desde ? "Esperando al médico" : "Estás en la sala de espera") : "Esperando al paciente"}</h2><p>{rol === "paciente" ? "El médico te dará paso. Deja esta página abierta." : "Aparecerá aquí cuando entre."}</p></>}
        {fase === "sin_admitir" && <><h2>El paciente está en espera</h2><button className="boton" disabled={admitiendo} onClick={async () => { setAdmitiendo(true); try { await admitir?.(); } finally { setAdmitiendo(false); } }}>Admitir al paciente</button></>}
        {fase === "llamando" && <p>Estableciendo el video…</p>}
        {fase === "reconectando" && <><h2>Reconectando…</h2><p>{caida && rol === "paciente" ? "Si no vuelve, el médico te llamará al celular registrado." : "Se recupera sola. No cierres la página."}</p></>}
        {fase === "fin" && <><h2>{FIN[v?.motivoFin ?? ""] ?? "La sala se cerró."}</h2><a className="boton" href={salida}>Continuar</a></>}
        {fase === "otra_pestana" && <><h2>Abriste la consulta en otra pestaña</h2><button className="boton" onClick={() => setVuelta((x) => x + 1)}>Usar esta</button></>}
        {fase === "sin_acceso" && <><h2>No pudimos entrar a la sala</h2><p>Puede que ya esté cerrada o que falle tu internet.</p><a className="boton" href={salida}>Volver a la cita</a></>}
      </div>}
      {fase === "conectada" && !v!.otro.cam && <div className="mensaje" style={{ pointerEvents: "none" }}><p>{otro} tiene la cámara apagada. El audio sigue activo.</p></div>}
      <video ref={propio} className={`propio ${cara === "user" ? "espejo" : ""}`} autoPlay playsInline muted aria-label="Tu video" hidden={!cam} />
    </div>
    <div role="status" style={{ padding: "0 16px" }}>{fase === "conectada" && !v!.otro.mic && <p style={{ margin: "10px 0" }}>{otro} tiene el micrófono en silencio.</p>}{v?.calidad === "mala" && fase === "conectada" && !soloAudio && <p style={{ margin: "10px 0" }}>La conexión está mala. Prueba «Solo audio».</p>}{aviso && <p style={{ margin: "10px 0" }}>{aviso}</p>}</div>
    {mudo && <p style={{ padding: "0 16px" }}><button className="boton" onClick={sonar}>Activar el sonido</button></p>}
    <div className="controles" style={{ paddingTop: 12 }}>
      <button aria-pressed={!mic} onClick={alternarMic}>{mic ? "Silenciar" : "Activar micrófono"}</button>
      <button aria-pressed={!cam} onClick={alternarCam}>{cam ? "Apagar cámara" : "Encender cámara"}</button>
      {camaras.length > 1 && cam && <button onClick={girar}>Cambiar cámara</button>}
      <button aria-pressed={soloAudio} onClick={alternarSolo}>Solo audio</button>
      <button aria-pressed={bajo} onClick={alternarBajo}>Bajo consumo</button>
      <button aria-expanded={verDisp} onClick={() => setVerDisp(!verDisp)}>Dispositivos</button>
      <button onClick={pantallaCompleta}>Pantalla completa</button>
      <button aria-expanded={verChat} disabled={!enLlamada} onClick={() => { abierto.current = !verChat; setVerChat(!verChat); setNuevos(0); }}>Chat{nuevos > 0 && ` (${nuevos})`}</button>
      {rol === "paciente" && <a className="boton peligro" href={salida}>Salir</a>}
    </div>
    {verDisp && <div className="dispositivos">{([["mic", "audioinput", "Micrófono"], ["cam", "videoinput", "Cámara"], ["salida", "audiooutput", "Altavoz"]] as const).map(([k, t, n]) => lista(t).length > 0 && <label key={k}>{n}<select defaultValue={k === "salida" ? undefined : m.current[k === "mic" ? "audio" : "video"]?.getSettings().deviceId} onChange={(e) => elegir(k, e.target.value)}>{lista(t).map((d, i) => <option key={d.deviceId} value={d.deviceId}>{d.label || `${n} ${i + 1}`}</option>)}</select></label>)}</div>}
    {verChat && <div className="chat"><ol ref={fin} aria-live="polite" aria-label="Mensajes">{chat.map((c, i) => <li key={i} className={c.yo ? "yo" : ""}>{c.t}</li>)}</ol>
      <form onSubmit={(e) => { e.preventDefault(); const f = e.currentTarget, t = String(new FormData(f).get("t")).trim(); if (!t) return; if (ll.current?.chat(t)) { setChat((c) => [...c, { yo: true, t }]); f.reset(); setAviso(""); } else setAviso("El mensaje no salió: no hay conexión con la otra persona."); }}><input name="t" aria-label="Mensaje" maxLength={1000} autoComplete="off" /><button>Enviar</button></form><p className="chico" style={{ margin: "8px 0 0" }}>El chat no se guarda.</p></div>}
  </section>);
}
