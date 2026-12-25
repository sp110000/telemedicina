/**
 * Videollamada WebRTC entre dos. El médico es siempre quien ofrece, así nunca chocan dos ofertas.
 * Cada RTCPeerConnection lleva un identificador («gen»): si llega una oferta con otro, el paciente empieza de nuevo.
 */
export type Rol = "medico" | "paciente";
export type Vista = {
  fase: "conectando" | "espera" | "sin_admitir" | "llamando" | "conectada" | "reconectando" | "fin" | "otra_pestana" | "sin_acceso";
  motivoFin?: string; otroPresente: boolean; calidad: "" | "buena" | "regular" | "mala"; desde: number | null; caidaDesde: number | null;
  otro: { mic: boolean; cam: boolean };
};
type Modo = { mic: boolean; cam: boolean; soloAudio: boolean; bajo: boolean };
type Senal = { sdp?: RTCSessionDescriptionInit; cand?: RTCIceCandidateInit; gen?: string; n?: number; modo?: Modo };

export class Llamada {
  readonly remoto = new MediaStream();
  vista: Vista = { fase: "conectando", otroPresente: false, calidad: "", desde: null, caidaDesde: null, otro: { mic: true, cam: true } };
  modo: Modo = { mic: true, cam: true, soloAudio: false, bajo: false };
  private ajeno: Modo = { mic: true, cam: true, soloAudio: false, bajo: false };
  private ws?: WebSocket; private pc?: RTCPeerConnection; private ice: RTCIceServer[] = [];
  private par = crypto.randomUUID(); private parOtro: string | null = null;
  private gen = ""; private n = 0; private ultimaOferta = 0; private intentos = 0; private pendientes: RTCIceCandidateInit[] = [];
  private cola: Promise<unknown> = Promise.resolve(); private fallos = 0; private ultimoMensaje = 0; private cerrada = false; private admitido = false;
  private relojes: ReturnType<typeof setInterval>[] = []; private espera?: ReturnType<typeof setTimeout>; private antes = { perdidos: 0, recibidos: 0 };

  constructor(private rol: Rol, private cita: string, private pistas: { audio: MediaStreamTrack | null; video: MediaStreamTrack | null }, private avisar: (v: Vista) => void, private alChat: (t: string) => void) {}

  empezar() {
    this.conectar();
    this.relojes.push(setInterval(() => this.vigilar(), 2000), setInterval(() => this.enviar({ t: "ice" }), 240_000), setInterval(() => void this.medir(), 2000));
    window.addEventListener("online", this.enLinea);
  }
  private enLinea = () => { if (!this.cerrada && this.ws?.readyState !== 1) { clearTimeout(this.espera); this.ws?.close(); this.conectar(); } this.ultimaOferta = 0; };
  private poner(p: Partial<Vista>) { this.vista = { ...this.vista, ...p }; if (!this.cerrada) this.avisar(this.vista); }
  private enviar(m: object) { if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(m)); }
  private senal(d: Senal) { this.enviar({ t: "senal", d }); }
  chat(texto: string) { if (this.ws?.readyState !== 1 || !this.admitido || !this.vista.otroPresente) return false; this.enviar({ t: "chat", texto }); return true; }

  private conectar() {
    const ws = new WebSocket(`${location.origin.replace(/^http/, "ws")}/ws?rol=${this.rol}&cita=${this.cita}&par=${this.par}`);
    this.ws = ws;
    ws.onopen = () => { this.fallos = 0; this.ultimoMensaje = Date.now(); };
    ws.onmessage = (e) => { if (this.ws !== ws) return; this.ultimoMensaje = Date.now(); this.recibir(JSON.parse(e.data as string)); };
    ws.onclose = (e) => {
      if (this.ws !== ws || this.cerrada) return;
      if (this.vista.fase === "fin") return;
      if (e.code === 4001) { this.soltar(); return this.poner({ fase: "otra_pestana" }); }
      this.fallos++;
      // La llamada sigue viva aunque se corte la señalización: solo se cambia el mensaje si tampoco hay video.
      if (this.pc?.connectionState !== "connected") this.poner({ fase: this.fallos > 4 && !this.admitido ? "sin_acceso" : this.vista.desde ? "reconectando" : "conectando" });
      this.espera = setTimeout(() => this.conectar(), Math.min(1000 * 2 ** (this.fallos - 1), 5000));
    };
  }
  private recibir(m: { t: string; [k: string]: unknown }) {
    if (m.t === "fin") { this.soltar(); this.poner({ fase: "fin", motivoFin: String(m.motivo) }); return; }
    if (m.t === "chat") return this.alChat(String(m.texto));
    if (m.t === "senal") { const d = m.d as Senal; this.cola = this.cola.then(() => this.alSenal(d)).catch(() => undefined); return; }
    if (m.t !== "estado") return;
    const presente = !!m[this.rol === "medico" ? "paciente" : "medico"];
    this.admitido = !!m.admitido;
    if (m.ice) { this.ice = m.ice as RTCIceServer[]; try { this.pc?.setConfiguration({ iceServers: this.ice }); } catch { /* cerrada */ } }
    const viva = this.pc?.connectionState === "connected";
    this.poner({ otroPresente: presente, desde: this.admitido ? (this.vista.desde ?? Date.now() - Number(m.lleva ?? 0)) : null,
      fase: viva ? "conectada" : !this.admitido ? (this.rol === "medico" ? (presente ? "sin_admitir" : "espera") : "espera") : presente ? (this.vista.caidaDesde ? "reconectando" : "llamando") : this.vista.caidaDesde ? "reconectando" : "espera" });
    if (!this.admitido) return;
    if (presente) this.senal({ modo: this.modo });
    if (this.rol === "medico" && presente && m.par !== this.parOtro) { this.parOtro = m.par as string; this.cola = this.cola.then(() => this.nueva()).catch(() => undefined); }
  }

  private crear() {
    this.pc?.close();
    const pc = new RTCPeerConnection({ iceServers: this.ice });
    this.pc = pc; this.pendientes = []; this.antes = { perdidos: 0, recibidos: 0 };
    for (const t of this.remoto.getTracks()) this.remoto.removeTrack(t);
    pc.onicecandidate = (e) => { if (e.candidate) this.senal({ cand: e.candidate.toJSON(), gen: this.gen }); };
    pc.ontrack = (e) => { if (this.pc !== pc) return; for (const t of this.remoto.getTracks()) if (t.kind === e.track.kind) this.remoto.removeTrack(t); this.remoto.addTrack(e.track); this.poner({}); };
    pc.onconnectionstatechange = () => {
      if (this.pc !== pc) return;
      if (pc.connectionState === "connected") { this.intentos = 0; this.poner({ fase: "conectada", caidaDesde: null }); void this.aplicar(); }
      else if (["disconnected", "failed"].includes(pc.connectionState)) this.poner({ fase: "reconectando", calidad: "", caidaDesde: this.vista.caidaDesde ?? Date.now() });
    };
    return pc;
  }
  private async nueva() {
    const pc = this.crear();
    this.gen = crypto.randomUUID(); this.intentos = 0;
    for (const k of ["audio", "video"] as const) { const t = pc.addTransceiver(k, { direction: "sendrecv" }); await t.sender.replaceTrack(this.pistas[k]); }
    await this.ofrecer(false);
  }
  private async ofrecer(iceRestart: boolean) {
    const pc = this.pc;
    if (!pc) return;
    this.ultimaOferta = Date.now();
    const n = ++this.n;
    await pc.setLocalDescription(await pc.createOffer({ iceRestart }));
    this.senal({ sdp: pc.localDescription!.toJSON(), gen: this.gen, n });
  }
  private async alSenal(d: Senal) {
    if (d.modo) { this.ajeno = d.modo; this.poner({ otro: { mic: d.modo.mic, cam: d.modo.cam && !d.modo.soloAudio } }); return this.aplicar(); }
    if (d.sdp?.type === "offer" && this.rol === "paciente") {
      if (d.gen !== this.gen || !this.pc) { this.gen = d.gen!; this.crear(); }
      const pc = this.pc!;
      await pc.setRemoteDescription(d.sdp);
      for (const t of pc.getTransceivers()) { t.direction = "sendrecv"; const k = t.receiver.track.kind as "audio" | "video"; if (t.sender.track !== this.pistas[k]) await t.sender.replaceTrack(this.pistas[k]); }
      await pc.setLocalDescription(await pc.createAnswer());
      this.senal({ sdp: pc.localDescription!.toJSON(), gen: d.gen, n: d.n });
      await this.vaciar();
    } else if (d.sdp?.type === "answer" && this.rol === "medico" && d.gen === this.gen && d.n === this.n && this.pc?.signalingState === "have-local-offer") {
      await this.pc.setRemoteDescription(d.sdp);
      await this.vaciar();
    } else if (d.cand && (d.gen === this.gen || this.rol === "paciente")) {
      if (d.gen === this.gen && this.pc?.remoteDescription) await this.pc.addIceCandidate(d.cand).catch(() => undefined);
      else this.pendientes.push(d.cand);
    }
  }
  private async vaciar() { for (const c of this.pendientes.splice(0)) await this.pc!.addIceCandidate(c).catch(() => undefined); }

  /** Cada 2 s: señalización muda, y conexión caída que el médico debe volver a negociar. */
  private vigilar() {
    if (this.cerrada || this.vista.fase === "fin") return;
    if (this.ws?.readyState === 1) { if (Date.now() - this.ultimoMensaje > 12_000) this.ws.close(); else this.enviar({ t: "ping" }); }
    if (this.rol !== "medico" || !this.admitido || !this.vista.otroPresente || this.ws?.readyState !== 1 || !this.pc || this.pc.connectionState === "connected") return;
    if (Date.now() - this.ultimaOferta < 7000) return;
    this.ultimaOferta = Date.now(); this.intentos++;
    this.enviar({ t: "ice" }); // credenciales frescas antes de reintentar
    setTimeout(() => { this.cola = this.cola.then(() => (this.pc?.connectionState === "connected" ? undefined : this.intentos > 3 ? this.nueva() : this.ofrecer(true))).catch(() => undefined); }, 300);
  }
  private async medir() {
    const pc = this.pc;
    if (pc?.connectionState !== "connected") return;
    let rtt = 0, perdidos = 0, recibidos = 0;
    (await pc.getStats()).forEach((r) => {
      if (r.type === "candidate-pair" && r.nominated && r.state === "succeeded") rtt = (r.currentRoundTripTime ?? 0) * 1000;
      if (r.type === "inbound-rtp") { perdidos += r.packetsLost ?? 0; recibidos += r.packetsReceived ?? 0; }
    });
    const p = Math.max(0, perdidos - this.antes.perdidos), q = recibidos - this.antes.recibidos, falla = p + q > 0 ? p / (p + q) : 0;
    this.antes = { perdidos, recibidos };
    const calidad = rtt > 600 || falla > 0.1 ? "mala" : rtt > 300 || falla > 0.03 ? "regular" : "buena";
    if (calidad !== this.vista.calidad) this.poner({ calidad });
  }

  /** Aplica lo que ambos pidieron: solo audio y bajo consumo valen para los dos sentidos. */
  private async aplicar() {
    for (const s of this.pc?.getSenders() ?? []) {
      if (s.track?.kind !== "video") continue;
      const p = s.getParameters(), bajo = this.modo.bajo || this.ajeno.bajo;
      if (!p.encodings?.length) continue;
      Object.assign(p.encodings[0], { active: !this.ajeno.soloAudio, maxBitrate: bajo ? 200_000 : 1_200_000, scaleResolutionDownBy: bajo ? 2 : 1, maxFramerate: bajo ? 12 : 30 });
      await s.setParameters(p).catch(() => undefined);
    }
  }
  async cambiarModo(m: Partial<Modo>) { this.modo = { ...this.modo, ...m }; if (this.admitido) this.senal({ modo: this.modo }); await this.aplicar(); }
  async cambiarPista(k: "audio" | "video", t: MediaStreamTrack | null) {
    this.pistas[k] = t;
    for (const x of this.pc?.getTransceivers() ?? []) if (x.receiver.track.kind === k) await x.sender.replaceTrack(t).catch(() => undefined);
    await this.aplicar();
  }
  private soltar() { this.pc?.close(); this.pc = undefined; for (const r of this.relojes.splice(0)) clearInterval(r); clearTimeout(this.espera); }
  terminar() { this.cerrada = true; window.removeEventListener("online", this.enLinea); this.soltar(); this.ws?.close(); }
}
