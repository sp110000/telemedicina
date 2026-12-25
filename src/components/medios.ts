/** Cámara y micrófono, con mensajes que dicen qué hacer. */
export type Medios = { audio: MediaStreamTrack | null; video: MediaStreamTrack | null };
const VIDEO = { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 24 } };
export const pedirAudio = async (id?: string) => (await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, ...(id && { deviceId: { exact: id } }) } })).getAudioTracks()[0];
export const pedirVideo = async (o: { id?: string; cara?: "user" | "environment" } = {}) => (await navigator.mediaDevices.getUserMedia({ video: { ...VIDEO, ...(o.id ? { deviceId: { exact: o.id } } : { facingMode: o.cara ?? "user" }) } })).getVideoTracks()[0];
export function mensajeMedios(e: unknown) {
  const n = (e as { name?: string })?.name;
  if (!navigator.mediaDevices) return "Este navegador no permite videollamadas aquí. Abre el enlace en Chrome, Safari, Edge o Firefox actualizado.";
  if (n === "NotAllowedError" || n === "SecurityError") return "El navegador no tiene permiso. Actívalo en el ícono junto a la dirección de la página y vuelve a intentar.";
  if (n === "NotReadableError" || n === "AbortError") return "Otra aplicación está usando la cámara o el micrófono. Ciérrala y vuelve a intentar.";
  if (n === "NotFoundError" || n === "OverconstrainedError") return "No encontramos cámara o micrófono en este equipo.";
  return "No se pudo abrir la cámara o el micrófono. Vuelve a intentar.";
}
/** Pide los dos juntos (un solo permiso). Si falla el video, sigue solo con audio. */
export async function abrirMedios(): Promise<Medios & { aviso?: string }> {
  if (!navigator.mediaDevices) throw new Error("sin medios");
  try {
    const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: { ...VIDEO, facingMode: "user" } });
    return { audio: s.getAudioTracks()[0], video: s.getVideoTracks()[0] };
  } catch (e) {
    const audio = await pedirAudio();
    return { audio, video: null, aviso: `Seguimos solo con audio. ${mensajeMedios(e)}` };
  }
}
