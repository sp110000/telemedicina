"use server";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { leer, volver } from "@/lib/acciones";
import { esquemaBanco, guardarBanco } from "@/lib/ajustes";
import { auditar } from "@/lib/auditoria";
import { HORAS_PARA_PAGAR } from "@/lib/config";
import { intentarCorreo } from "@/lib/correo";
import { fechaHora } from "@/lib/fechas";
import { cambiarPago, ErrorPago, type EstadoPago } from "@/lib/pagos";
import { exigirAdmin } from "@/lib/sesion";

export async function resolverPago(citaId: string, f: FormData) {
  const s = await exigirAdmin(), nuevo = String(f.get("nuevo")) as EstadoPago, nota = String(f.get("nota") ?? "").trim().slice(0, 300);
  if (!["aprobado", "rechazado", "devuelto"].includes(nuevo)) volver("/admin", { error: "Acción desconocida." });
  if (nuevo !== "aprobado" && nota.length < 5) volver("/admin", { error: "Escribe una nota: el paciente la verá." });
  let r;
  try {
    r = await db.transaction((tx) => cambiarPago(tx, { citaId }, nuevo, { tipo: "admin", id: s.user.id }, { nota: nuevo === "aprobado" ? "" : nota, ...(nuevo === "rechazado" && { venceEn: new Date(Date.now() + HORAS_PARA_PAGAR * 3_600_000) }) }));
  } catch (e) { if (e instanceof ErrorPago) volver("/admin", { error: e.message }); throw e; }
  const p = await db.query.paciente.findFirst({ where: eq(schema.paciente.id, r.cita.pacienteId) });
  const ver = `\n\nPara ver tu cita: ${process.env.BETTER_AUTH_URL}/acceder`;
  const [asunto, texto] = nuevo === "aprobado" ? (r.porDevolver ? ["Recibimos tu pago tarde", "El horario ya no estaba disponible. Te devolveremos el dinero."] : ["Tu cita está confirmada", `Recibimos tu pago. Tu cita es el ${fechaHora(r.cita.inicio)} (hora de Colombia).\n\nPuedes entrar desde 30 minutos antes.`])
    : nuevo === "rechazado" ? ["Revisa tu comprobante", "No pudimos confirmar tu pago. Entra para ver el motivo y subir otro comprobante."] : ["Devolvimos tu pago", "Entra para ver el detalle."];
  await intentarCorreo({ para: p!.correo, asunto, texto: texto + ver });
  volver("/admin", { ok: nuevo === "aprobado" ? (r.porDevolver ? "Pago aprobado, pero el horario ya no estaba: queda por devolver." : "Pago aprobado y cita confirmada.") : nuevo === "rechazado" ? "Comprobante rechazado. El paciente tiene dos horas para corregirlo." : "Quedó registrada la devolución." });
}
export async function cambiarBanco(f: FormData) {
  const s = await exigirAdmin();
  await guardarBanco(leer(esquemaBanco, f, "/admin/banco"));
  await auditar({ tipo: "admin", id: s.user.id }, "banco.guardar", "ajuste", "banco");
  volver("/admin/banco", { ok: "Cuenta guardada." });
}
