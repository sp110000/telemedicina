import type { Metadata, Viewport } from "next";
import "@fontsource-variable/instrument-sans";
import "./globals.css";
import Link from "next/link";
import { headers } from "next/headers";
import { Icono } from "@/components/comunes";
import { Menu } from "@/components/menu";
import { auth, roles } from "@/lib/auth";
import { atencionReal } from "@/lib/config";
import { sesionPaciente } from "@/lib/sesion-paciente";

// Cada página se arma por petición: el nonce de la CSP y el interruptor de atención real se leen siempre en el servidor.
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: { default: "Telemedicina · historiasclinicas.net", template: "%s · Telemedicina" }, description: "Consulta con un médico por videollamada, desde el navegador. No es para urgencias." };
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#ffffff" };

export default async function Raiz({ children }: { children: React.ReactNode }) {
  const [s, p] = await Promise.all([auth.api.getSession({ headers: await headers() }), sesionPaciente()]);
  const r = s?.user.twoFactorEnabled ? roles(s.user) : [];
  const enlaces: [string, string][] = r.length
    ? [...(r.includes("medico") ? ([["/medico", "Consultas"], ["/medico/agenda", "Agenda"], ["/medico/perfil", "Perfil"], ["/medico/consentimiento", "Consentimiento"]] as [string, string][]) : []),
       ...(r.includes("admin") ? ([["/admin", "Pagos"], ["/admin/reservas", "Reservas"], ["/admin/banco", "Cuenta bancaria"], ["/admin/auditoria", "Auditoría"]] as [string, string][]) : [])]
    : [["/reservar", "Reservar"], [p ? "/mi" : "/acceder", "Mis citas"]];
  return (<html lang="es-CO"><body>
    <a className="saltar" href="#contenido">Saltar al contenido</a>
    {!atencionReal() && <div className="demo" role="note"><p className="ancho"><strong>Demostración.</strong> No es atención médica real. No escribas datos verdaderos ni transfieras dinero.</p></div>}
    <header className="cabecera"><div className="ancho"><Link className="marca" href="/"><Icono />Telemedicina</Link><Menu enlaces={enlaces} salir={s ? "personal" : p ? "paciente" : undefined} /></div></header>
    <main id="contenido">{children}</main>
    <footer><div className="ancho fila entre"><span>No es para urgencias. En Colombia, llama al <a href="tel:123">123</a>.</span><span className="fila"><Link href="/consentimiento">Consentimiento y datos</Link>{!s && <Link href="/ingresar">Personal</Link>}<a href="https://www.historiasclinicas.net/">historiasclinicas.net</a></span></div></footer>
  </body></html>);
}
