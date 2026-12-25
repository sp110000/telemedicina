"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
/** Vuelve a pedir la página mientras esté a la vista. */
export function Refrescar({ cada }: { cada: number }) {
  const r = useRouter();
  useEffect(() => { const i = setInterval(() => { if (document.visibilityState === "visible") r.refresh(); }, cada * 1000); return () => clearInterval(i); }, [r, cada]);
  return null;
}
