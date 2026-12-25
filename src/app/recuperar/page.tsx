"use client";
import { useState } from "react";
import { authCliente } from "@/lib/auth-cliente";
import { Campo } from "@/components/comunes-cliente";
export default function P() {
  const [ok, setOk] = useState(false);
  return (<div className="ancho" style={{ maxWidth: 460 }}><h1>Recuperar la contraseña</h1>{ok ? <p role="status" className="alerta ok">Si el correo es del personal, llegará un enlace que vence en 24 horas.</p> : <form method="post" className="pila" onSubmit={async (e) => { e.preventDefault(); await authCliente.requestPasswordReset({ email: String(new FormData(e.currentTarget).get("correo")) }); setOk(true); }}><Campo id="correo" rotulo="Correo"><input id="correo" name="correo" type="email" autoComplete="username" required /></Campo><div><button className="boton">Enviar enlace</button></div></form>}</div>);
}
