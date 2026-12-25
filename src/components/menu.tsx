"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { authCliente } from "@/lib/auth-cliente";
import { salirPaciente } from "@/app/acceder/acciones";

export function Menu({ enlaces, salir }: { enlaces: [string, string][]; salir?: "personal" | "paciente" }) {
  const ruta = usePathname();
  return (<nav className="menu" aria-label="Principal">
    {enlaces.map(([h, t]) => <Link key={h} href={h} aria-current={ruta === h ? "page" : undefined}>{t}</Link>)}
    {salir && <button onClick={async () => { if (salir === "personal") await authCliente.signOut(); else await salirPaciente(); window.location.href = "/"; }}>Salir</button>}
  </nav>);
}
