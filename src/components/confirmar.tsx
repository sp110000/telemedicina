"use client";
/** Botón de envío que pide confirmación. */
export function BotonConfirmar({ pregunta, clase = "boton peligro", children }: { pregunta: string; clase?: string; children: React.ReactNode }) {
  return <button className={clase} onClick={(e) => { if (!window.confirm(pregunta)) e.preventDefault(); }}>{children}</button>;
}
