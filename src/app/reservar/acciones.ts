"use server";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { medicoActivo } from "@/lib/agenda";
import { objeto } from "@/lib/acciones";
import { datosPaciente, ErrorReserva, esquemaReserva, reservar } from "@/lib/reservas";
import { DemasiadosIntentos, ip, limitar } from "@/lib/limite";
import { abrirSesionPaciente, citaDePaciente, crearEnlace, sesionPaciente } from "@/lib/sesion-paciente";
import { intentarCorreo } from "@/lib/correo";
import { fechaHora } from "@/lib/fechas";
import { vencerPagos } from "@/lib/pagos";

export type EstadoReserva = { errores?: Record<string, string>; general?: string };

export async function crearReserva(_: EstadoReserva, f: FormData): Promise<EstadoReserva> {
  let destino: string;
  try {
    await limitar("reserva", await ip(), Number(process.env.LIMITE_RESERVAS) || 10, 60);
    const crudo: Record<string, unknown> = objeto(f);
    let origen: { citaId: string; pacienteId: string } | undefined, medico = await medicoActivo();
    if (typeof crudo.control === "string") {
      // Control: los datos salen de la ficha, nunca del formulario.
      const s = await sesionPaciente(), c = s && (await citaDePaciente(s, crudo.control));
      if (!c || c.estado !== "cerrada") return { general: "No encontramos la consulta de origen." };
      const p = datosPaciente((await db.query.paciente.findFirst({ where: eq(schema.paciente.id, c.pacienteId) }))!);
      Object.assign(crudo, { nombres: p.nombres, apellidos: p.apellidos, tipoDocumento: p.tipoDocumento, documento: p.documento, nacimiento: p.nacimiento, celular: p.celular, correo: p.correo });
      origen = { citaId: c.citaOrigenId ?? c.id, pacienteId: c.pacienteId };
      medico = await db.query.medico.findFirst({ where: eq(schema.medico.id, c.medicoId) });
    }
    const r = esquemaReserva.safeParse(crudo);
    if (!r.success) return { errores: Object.fromEntries(r.error.issues.map((i) => [String(i.path[0]), i.message])), general: "Revisa los campos marcados." };
    if (!medico?.activo) return { general: "La agenda todavía no está abierta." };
    await vencerPagos();
    const x = await reservar({ medico, datos: r.data, origen });
    if (!origen) await abrirSesionPaciente(x.pacienteId, x.citaId);
    await intentarCorreo({ para: r.data.correo, asunto: x.confirmada ? "Tu cita está confirmada" : "Tu reserva: falta el pago",
      texto: `Tu cita es el ${fechaHora(new Date(r.data.inicio))} (hora de Colombia).\n\nEntra con este enlace, que sirve una sola vez y vence en 24 horas:\n${await crearEnlace(x.pacienteId, 1440)}\n\nDespués puedes pedir otro en ${process.env.BETTER_AUTH_URL}/acceder\n\nNo es para urgencias. En Colombia, llama al 123.` });
    destino = `/mi/citas/${x.citaId}`;
  } catch (e) {
    if (e instanceof ErrorReserva || e instanceof DemasiadosIntentos) return { general: e.message };
    throw e;
  }
  redirect(destino);
}
