import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { db, schema } from "@/db";
import { horariosLibres, type Medico } from "@/lib/agenda";
import { bancoParaPagar, guardarBanco } from "@/lib/ajustes";
import { DATOS_BORRADOR, TEXTO_BORRADOR } from "@/lib/consentimiento-borrador";
import { diaIso, sumarDias } from "@/lib/fechas";
import { guardarArchivo, leerArchivo } from "@/lib/archivos";
import { cambiarPago, procesarTransaccion, vencerPagos } from "@/lib/pagos";
import { bloquear, esquemaReserva, reprogramar, reservar, revocarConsentimiento } from "@/lib/reservas";
import { checksumEvento, verificarEvento, type Transaccion } from "@/lib/wompi";

let m: Medico, n = 1000;
const datos = (inicio: Date, x: object = {}) => esquemaReserva.parse({ inicio: inicio.toISOString(), tipoDocumento: "CC", documento: `77${n++}`, nombres: "Paciente", apellidos: "Sintético", nacimiento: "1990-01-01", celular: "3000000000", correo: `x${n}@ejemplo.test`, motivo: "Motivo de prueba", versionConsentimiento: "b1", consentimiento: "si", autorizaDatos: "si", noUrgencia: "si", ...x });
const cita = async (id: string) => (await db.query.cita.findFirst({ where: eq(schema.cita.id, id) }))!;
const pago = async (id: string) => (await db.query.pago.findFirst({ where: eq(schema.pago.citaId, id) }))!;
const mover = (id: string, a: Parameters<typeof cambiarPago>[2]) => db.transaction((tx) => cambiarPago(tx, { citaId: id }, a, { tipo: "admin" }));
const nueva = async (x: object = {}) => { const [h] = await horariosLibres(m); return (await reservar({ medico: m, datos: datos(h, x) })).citaId; };

beforeAll(async () => { await db.insert(schema.consentimientoVersion).values({ version: "b1", texto: TEXTO_BORRADOR, textoDatos: DATOS_BORRADOR, vigente: true }); });
beforeEach(async () => {
  const userId = randomUUID(), id = randomUUID();
  await db.insert(schema.user).values({ id: userId, name: "Médico", email: `${userId}@ejemplo.test`, role: "medico" });
  [m] = await db.insert(schema.medico).values({ id, userId, slug: id, nombre: "Médico de prueba", precioCop: 50_000, precioControlCop: 0, anticipacionHoras: 0, maximoDiario: 60, duracionMin: 20, entreCitasMin: 10, ventanaDias: 5 }).returning();
  await db.insert(schema.horario).values([0, 1, 2, 3, 4, 5, 6].map((dia) => ({ id: randomUUID(), medicoId: id, dia, desdeMin: 0, hastaMin: 1440 })));
});
afterEach(() => { process.env.ATENCION_REAL = "false"; });

describe("reservas simultáneas", () => {
  it("de 12 a la vez por el mismo horario solo gana una", async () => {
    const h = (await horariosLibres(m))[4], r = await Promise.allSettled(Array.from({ length: 12 }, () => reservar({ medico: m, datos: datos(h) })));
    expect(r.filter((x) => x.status === "fulfilled")).toHaveLength(1);
    expect(await db.query.cita.findMany({ where: eq(schema.cita.medicoId, m.id) })).toHaveLength(1);
  });
  it("la base lo impide aunque el código fallara, también si solo se cruzan en parte", async () => {
    const c = await cita(await nueva());
    const corrida = { ...c, id: randomUUID(), inicio: new Date(c.inicio.getTime() + 5 * 60_000), fin: new Date(c.fin.getTime() + 5 * 60_000), ocupadoHasta: new Date(c.ocupadoHasta.getTime() + 5 * 60_000) };
    await expect(db.insert(schema.cita).values(corrida)).rejects.toMatchObject({ cause: { code: "23P01" } });
    await db.update(schema.cita).set({ estado: "cancelada" }).where(eq(schema.cita.id, c.id)); await db.insert(schema.cita).values(corrida);
  });
  it("el máximo diario se cumple con reservas simultáneas", async () => {
    await db.update(schema.medico).set({ maximoDiario: 2 }).where(eq(schema.medico.id, m.id)); m.maximoDiario = 2;
    const manana = sumarDias(diaIso(new Date()), 1), hs = (await horariosLibres(m)).filter((h) => diaIso(h) === manana).slice(0, 6);
    const r = await Promise.allSettled(hs.map((h) => reservar({ medico: m, datos: datos(h) })));
    expect(r.filter((x) => x.status === "fulfilled")).toHaveLength(2);
  });
});
describe("pagos", () => {
  it("sigue los estados permitidos y audita cada cambio", async () => {
    const id = await nueva(); await mover(id, "en_revision"); await mover(id, "rechazado"); await mover(id, "en_revision"); await mover(id, "aprobado");
    expect((await cita(id)).estado).toBe("confirmada"); await expect(mover(id, "rechazado")).rejects.toThrow();
    await mover(id, "devuelto"); expect((await cita(id)).estado).toBe("cancelada");
    const a = await db.query.auditoria.findMany({ where: eq(schema.auditoria.entidadId, (await pago(id)).id) });
    expect(a.map((x) => x.accion)).toEqual(["pago.en_revision", "pago.rechazado", "pago.en_revision", "pago.aprobado", "pago.devuelto"]);
    await expect(db.delete(schema.auditoria).where(eq(schema.auditoria.id, a[0].id))).rejects.toThrow();
  });
  it("al vencer libera el horario, y un pago tardío queda por devolver si ya se ocupó", async () => {
    const id = await nueva(), h = (await cita(id)).inicio;
    await db.update(schema.pago).set({ venceEn: new Date(0) }).where(eq(schema.pago.citaId, id)); await vencerPagos();
    expect((await cita(id)).estado).toBe("vencida"); expect((await pago(id)).estado).toBe("vencido");
    await reservar({ medico: m, datos: datos(h) });
    await mover(id, "aprobado"); expect((await pago(id)).porDevolver).toBe(true); expect((await cita(id)).estado).toBe("vencida");
  });
  it("un pago tardío confirma si el horario sigue libre; un comprobante en revisión no vence", async () => {
    const id = await nueva(); await db.update(schema.pago).set({ venceEn: new Date(0) }).where(eq(schema.pago.citaId, id));
    await mover(id, "en_revision"); await vencerPagos(); expect((await cita(id)).estado).toBe("pendiente_pago");
    const otra = await nueva(); await db.update(schema.pago).set({ venceEn: new Date(0) }).where(eq(schema.pago.citaId, otra)); await vencerPagos(); await mover(otra, "aprobado"); expect((await cita(otra)).estado).toBe("confirmada");
  });
  it("aprobar después de la hora de la cita deja el dinero por devolver", async () => {
    const id = await nueva(); await mover(id, "en_revision"); await db.update(schema.cita).set({ inicio: new Date(1e12), fin: new Date(1e12 + 6e5), ocupadoHasta: new Date(1e12 + 6e5) }).where(eq(schema.cita.id, id));
    await mover(id, "aprobado"); expect((await pago(id)).porDevolver).toBe(true);
  });
});
describe("pasarela", () => {
  const t = async (id: string, x: Partial<Transaccion> = {}): Promise<Transaccion> => ({ id: randomUUID(), status: "APPROVED", reference: (await pago(id)).referencia, amount_in_cents: 5_000_000, currency: "COP", ...x });
  const firmar = (tr: Transaccion) => { const e = { event: "transaction.updated", data: { transaction: tr }, signature: { properties: ["transaction.id", "transaction.status", "transaction.amount_in_cents"], checksum: "" }, timestamp: 1 }; e.signature.checksum = checksumEvento(e); return e; };
  it("un aviso duplicado, incluso a la vez, cuenta una sola vez", async () => {
    const id = await nueva(), x = await t(id), r = await Promise.all([1, 2, 3, 4].map(() => procesarTransaccion(x)));
    expect(r.filter((y) => y === "aprobado")).toHaveLength(1); expect(r.filter((y) => y === "duplicado")).toHaveLength(3);
    expect(await db.query.auditoria.findMany({ where: eq(schema.auditoria.entidadId, (await pago(id)).id) })).toHaveLength(1);
  });
  it("un monto o una moneda distintos no confirman", async () => {
    const id = await nueva(); expect(await procesarTransaccion(await t(id, { amount_in_cents: 100 }))).toBe("monto_invalido"); expect(await procesarTransaccion(await t(id, { currency: "USD" }))).toBe("monto_invalido"); expect((await cita(id)).estado).toBe("pendiente_pago");
  });
  it("un aviso falso o alterado se rechaza", async () => {
    const e = firmar(await t(await nueva())); expect(verificarEvento(e)).not.toBeNull();
    expect(verificarEvento({ ...e, data: { transaction: { ...e.data.transaction, amount_in_cents: 1 } } })).toBeNull(); expect(verificarEvento({ ...e, signature: { ...e.signature, checksum: "0".repeat(64) } })).toBeNull(); expect(verificarEvento({})).toBeNull();
  });
});
describe("citas", () => {
  it("reprogramar conserva el pago y libera la hora anterior", async () => {
    const id = await nueva(), antes = (await cita(id)).inicio; await mover(id, "aprobado");
    const p = await pago(id); await reprogramar(m, id, (await horariosLibres(m))[6], { tipo: "medico" });
    const c = await cita(id); expect(c.inicio).not.toEqual(antes); expect(c.reprogramaciones).toBe(1); expect(await pago(id)).toEqual(p); expect((await horariosLibres(m)).map(Number)).toContain(antes.getTime());
  });
  it("otro médico no puede reprogramarla", async () => { const id = await nueva(); await mover(id, "aprobado"); await expect(reprogramar({ ...m, id: "otro" }, id, new Date(), { tipo: "medico" })).rejects.toThrow(); });
  it("revocar el consentimiento cancela y deja el pago por devolver; el texto aceptado se conserva", async () => {
    const id = await nueva(); await mover(id, "aprobado"); expect(await revocarConsentimiento(id, { tipo: "paciente" })).toBe(true);
    expect((await cita(id)).estado).toBe("cancelada"); expect((await pago(id)).porDevolver).toBe(true);
    const k = (await db.query.consentimiento.findFirst({ where: eq(schema.consentimiento.citaId, id) }))!; expect(k.texto).toBe(TEXTO_BORRADOR); expect(k.revocadoEn).not.toBeNull();
    await expect(revocarConsentimiento(id, { tipo: "paciente" })).rejects.toThrow();
  });
  it("no se bloquean fechas con citas", async () => { const d = diaIso((await cita(await nueva())).inicio); await expect(bloquear(m, d, d, "")).rejects.toThrow("Hay citas"); });
  it("el mismo documento con otro correo no abre la ficha ajena", async () => {
    const [a, b] = await horariosLibres(m), x = await reservar({ medico: m, datos: datos(a, { documento: "5550001", correo: "uno@ejemplo.test" }) }), y = await reservar({ medico: m, datos: datos(b, { documento: "5550001", correo: "dos@ejemplo.test" }) });
    expect(x.pacienteId).not.toBe(y.pacienteId);
  });
});
describe("atención real", () => {
  it("con el interruptor encendido no se reserva hasta completar todo", async () => {
    process.env.ATENCION_REAL = "true"; await expect(nueva()).rejects.toThrow("todavía no está abierta");
  });
  it("apagado, el paciente nunca ve la cuenta real", async () => {
    await guardarBanco({ banco: "Banco X", tipoCuenta: "Ahorros", cuenta: "123", titular: "T", documentoTitular: "", instrucciones: "" });
    expect((await bancoParaPagar())!.titular).toBe("Cuenta ficticia"); process.env.ATENCION_REAL = "true"; expect((await bancoParaPagar())!.cuenta).toBe("123");
  });
});
it("los archivos quedan cifrados en disco", async () => {
  const b = Buffer.from("%PDF-1.7\nTEXTO-CLINICO-SECRETO\n%%EOF"), id = await guardarArchivo(new File([b], "x.exe"), "documento");
  const { default: fs } = await import("node:fs"); expect(fs.readFileSync(`${process.env.DIR_ARCHIVOS}/${id.slice(0, 2)}/${id}`).includes("SECRETO")).toBe(false); expect((await leerArchivo(id))!.datos.equals(b)).toBe(true);
});
