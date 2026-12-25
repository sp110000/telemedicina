"use client";
import { useState } from "react";
import { authCliente } from "@/lib/auth-cliente";
import { Campo } from "@/components/comunes-cliente";
export default function P() {
  const [error, setError] = useState(""), [respaldo, setRespaldo] = useState(false);
  return (<div className="ancho" style={{ maxWidth: 460 }}><h1>Verificación en dos pasos</h1>{error && <p role="alert" className="alerta mal">{error}</p>}
    <form method="post" className="pila" onSubmit={async (e) => { e.preventDefault(); setError(""); const code = String(new FormData(e.currentTarget).get("codigo")).trim();
      const { error } = respaldo ? await authCliente.twoFactor.verifyBackupCode({ code }) : await authCliente.twoFactor.verifyTotp({ code: code.replace(/\s/g, "") });
      if (error) setError(error.status === 429 ? "Demasiados intentos. Espera unos minutos." : "El código no es correcto o ya venció."); else window.location.href = "/medico"; }}>
      <Campo id="codigo" rotulo={respaldo ? "Código de respaldo" : "Código de tu aplicación"}><input id="codigo" name="codigo" autoComplete="one-time-code" inputMode={respaldo ? "text" : "numeric"} required autoFocus /></Campo><div className="fila"><button className="boton">Verificar</button><button type="button" className="boton claro" onClick={() => setRespaldo(!respaldo)}>{respaldo ? "Usar la aplicación" : "Usar un código de respaldo"}</button></div></form></div>);
}
