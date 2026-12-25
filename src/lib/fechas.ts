export const ZONA = "America/Bogota";
const f = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("es-CO", { timeZone: ZONA, ...o });
const fHora = f({ hour: "numeric", minute: "2-digit", hour12: true });
const fDia = f({ weekday: "long", day: "numeric", month: "long" });
const fLarga = f({ weekday: "long", day: "numeric", month: "long", year: "numeric" });
const fCorta = f({ day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true });
export const hora = (d: Date) => fHora.format(d);
export const dia = (d: Date) => fDia.format(d);
export const fechaLarga = (d: Date) => fLarga.format(d);
export const fechaHora = (d: Date) => `${fLarga.format(d)}, ${fHora.format(d)}`;
export const fechaCorta = (d: Date) => fCorta.format(d);
/** AAAA-MM-DD en Bogotá. */
export const diaIso = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: ZONA }).format(d);
/** Colombia no tiene horario de verano: siempre UTC-5. */
export const deBogota = (iso: string, minutos = 0) => new Date(Date.parse(`${iso}T00:00:00-05:00`) + minutos * 60_000);
export const sumarDias = (iso: string, n: number) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
export const diaSemana = (iso: string) => new Date(`${iso}T12:00:00Z`).getUTCDay();
export function edad(nacimiento: string, hoy = diaIso(new Date())) {
  const a = Number(hoy.slice(0, 4)) - Number(nacimiento.slice(0, 4));
  return hoy.slice(5) < nacimiento.slice(5) ? a - 1 : a;
}
export const minutosAHora = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
export const DIAS = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
const cop = new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 });
export const pesos = (n: number) => cop.format(n);
