"use client";
import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { entrar } from "../acceder/acciones";
/** El token viene después de «#»: no llega al servidor ni a sus registros. Se canjea al pulsar, para que un antivirus de correo no lo gaste. */
export default function P() {
  const [t, setT] = useState<string | null>(null), [error, setError] = useState(""), [va, empezar] = useTransition();
  useEffect(() => { setT(new URLSearchParams(location.hash.slice(1)).get("t") ?? ""); history.replaceState(null, "", "/entrar"); }, []);
  return (<div className="ancho" style={{ maxWidth: 520 }}><h1>Entra a tus citas</h1>
    {error || t === "" ? <><p role="alert" className="alerta mal">{error || "El enlace está incompleto."}</p><Link className="boton" href="/acceder">Pedir otro enlace</Link></>
      : <button className="boton" disabled={!t || va} onClick={() => empezar(async () => { const r = await entrar(t!); if (r?.error) setError(r.error); })}>{va ? "Entrando…" : "Entrar"}</button>}</div>);
}
