"use client";
import { useState } from "react";
import QRCode from "qrcode";
import { authCliente } from "@/lib/auth-cliente";
import { Campo } from "@/components/comunes-cliente";
export default function P() {
  const [error, setError] = useState(""), [d, setD] = useState<{ qr: string; clave: string; codigos: string[] } | null>(null), [listo, setListo] = useState(false);
  return (<div className="ancho" style={{ maxWidth: 520 }}><h1>Activa la verificación en dos pasos</h1>{error && <p role="alert" className="alerta mal">{error}</p>}
    {listo ? <><p>Guarda estos códigos en un lugar seguro. Cada uno sirve una vez, si pierdes el celular.</p><pre className="caja num">{d!.codigos.join("\n")}</pre><a className="boton" href="/medico">Ya los guardé</a></>
      : !d ? <form method="post" className="pila" onSubmit={async (e) => { e.preventDefault(); setError(""); const { data, error } = await authCliente.twoFactor.enable({ password: String(new FormData(e.currentTarget).get("clave")) }); if (error || !data || !("totpURI" in data)) return setError("La contraseña no es correcta."); setD({ qr: await QRCode.toDataURL(data.totpURI, { width: 220, margin: 1 }), clave: new URL(data.totpURI).searchParams.get("secret") ?? "", codigos: data.backupCodes }); }}>
        <p>Es obligatoria para médicos y administradores. Necesitas una aplicación de códigos, como Google Authenticator o la de tu gestor de contraseñas.</p><Campo id="clave" rotulo="Tu contraseña"><input id="clave" name="clave" type="password" autoComplete="current-password" required /></Campo><div><button className="boton">Continuar</button></div></form>
      : <form method="post" className="pila" onSubmit={async (e) => { e.preventDefault(); setError(""); const { error } = await authCliente.twoFactor.verifyTotp({ code: String(new FormData(e.currentTarget).get("codigo")).replace(/\s/g, "") }); if (error) setError("El código no es correcto o ya venció."); else setListo(true); }}>
        <p>Escanea este código con la aplicación.</p><img src={d.qr} alt="Código QR para la aplicación" width={220} height={220} /><p className="chico">O escribe la clave: <code id="clave-totp">{d.clave}</code></p><Campo id="codigo" rotulo="Código de 6 dígitos"><input id="codigo" name="codigo" inputMode="numeric" autoComplete="one-time-code" required /></Campo><div><button className="boton">Activar</button></div></form>}</div>);
}
