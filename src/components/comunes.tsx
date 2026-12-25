import type { ReactNode } from "react";
import { ETIQUETA_PAGO } from "@/lib/pagos";

export const Icono = () => (<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="1.5" y="5" width="14.5" height="14" rx="3" /><path d="M16 10.5 22.5 7v10L16 13.5M8.75 9v6M5.75 12h6" /></svg>);
export function Mensajes({ ok, error }: { ok?: string; error?: string }) {
  return (<>{ok && <p role="status" className="alerta ok">{ok.slice(0, 200)}</p>}{error && <p role="alert" className="alerta mal">{error.slice(0, 200)}</p>}</>);
}
export const Campo = ({ id, rotulo, ayuda, children }: { id: string; rotulo: string; ayuda?: string; children: ReactNode }) => (<div className="campo"><label htmlFor={id}>{rotulo}</label>{children}{ayuda && <p className="chico">{ayuda}</p>}</div>);
const CITA: Record<string, [string, string]> = { pendiente_pago: ["Falta el pago", "aviso"], confirmada: ["Confirmada", "ok"], en_curso: ["En consulta", "ok"], cerrada: ["Terminada", ""], vencida: ["Venció sin pago", "mal"], cancelada: ["Cancelada", "mal"], no_asistio: ["No asistió", "mal"] };
export const EstadoCita = ({ e }: { e: string }) => <span className={`etiqueta ${CITA[e]?.[1] ?? ""}`}>{CITA[e]?.[0] ?? e}</span>;
const PAGO: Record<string, string> = { aprobado: "ok", en_revision: "aviso", pendiente: "aviso", rechazado: "mal", vencido: "mal" };
export const EstadoPago = ({ e }: { e: string }) => <span className={`etiqueta ${PAGO[e] ?? ""}`}>{ETIQUETA_PAGO[e] ?? e}</span>;
export const Urgencias = () => <p className="alerta mal"><strong>No es para urgencias.</strong> En Colombia, <a href="tel:123">llama al 123</a> o ve a urgencias.</p>;
