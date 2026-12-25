import type { ReactNode } from "react";
/** Sin nada del servidor: sirve también en componentes de cliente. */
export const Campo = ({ id, rotulo, ayuda, children }: { id: string; rotulo: string; ayuda?: string; children: ReactNode }) => (<div className="campo"><label htmlFor={id}>{rotulo}</label>{children}{ayuda && <p className="chico">{ayuda}</p>}</div>);
