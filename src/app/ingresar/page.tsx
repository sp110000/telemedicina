"use client";
import Link from "next/link";
import { useState } from "react";
import { authCliente } from "@/lib/auth-cliente";
import { Campo } from "@/components/comunes-cliente";
export default function P() {
  const [error, setError] = useState(""), [va, setVa] = useState(false);
  return (<div className="ancho" style={{ maxWidth: 460 }}><h1>Ingreso del personal</h1><p>¿Eres paciente? <Link href="/acceder">Entra a tus citas aquí</Link>.</p>{error && <p role="alert" className="alerta mal">{error}</p>}
    <form method="post" className="pila" onSubmit={async (e) => { e.preventDefault(); setVa(true); setError(""); const f = new FormData(e.currentTarget);
      const { data, error } = await authCliente.signIn.email({ email: String(f.get("correo")), password: String(f.get("clave")) });
      if (error) { setVa(false); return setError(error.status === 429 ? "Demasiados intentos. Espera unos minutos." : "El correo o la contraseña no son correctos."); }
      if (!(data as { twoFactorRedirect?: boolean }).twoFactorRedirect) window.location.href = "/medico"; }}>
      <Campo id="correo" rotulo="Correo"><input id="correo" name="correo" type="email" autoComplete="username" required /></Campo><Campo id="clave" rotulo="Contraseña"><input id="clave" name="clave" type="password" autoComplete="current-password" required /></Campo><div className="fila"><button className="boton" disabled={va}>Ingresar</button><Link href="/recuperar">Olvidé mi contraseña</Link></div></form></div>);
}
