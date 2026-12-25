"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { authCliente } from "@/lib/auth-cliente";
import { Campo } from "@/components/comunes-cliente";
export default function P() {
  const [token, setToken] = useState(""), [error, setError] = useState(""), [ok, setOk] = useState(false);
  useEffect(() => { const t = new URLSearchParams(location.hash.slice(1)).get("token"); if (t) { setToken(t); history.replaceState(null, "", "/restablecer"); } }, []);
  return (<div className="ancho" style={{ maxWidth: 460 }}><h1>Define tu contraseña</h1>{error && <p role="alert" className="alerta mal">{error}</p>}{ok ? <><p role="status" className="alerta ok">Contraseña guardada.</p><Link className="boton" href="/ingresar">Ingresar</Link></> : <form method="post" className="pila" onSubmit={async (e) => { e.preventDefault(); const f = new FormData(e.currentTarget), clave = String(f.get("clave")); if (clave !== f.get("otra")) return setError("Las contraseñas no coinciden."); const { error } = await authCliente.resetPassword({ newPassword: clave, token }); if (error) setError("El enlace venció o ya se usó. Pide otro en «Olvidé mi contraseña»."); else { setError(""); setOk(true); } }}>
    <Campo id="clave" rotulo="Contraseña nueva" ayuda="Mínimo 12 caracteres."><input id="clave" name="clave" type="password" minLength={12} autoComplete="new-password" required /></Campo><Campo id="otra" rotulo="Repite la contraseña"><input id="otra" name="otra" type="password" minLength={12} autoComplete="new-password" required /></Campo><div><button className="boton" disabled={!token}>Guardar</button></div></form>}</div>);
}
