import { createHmac } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { cifrar, descifrar } from "@/lib/cifrado";
import { tipoReal, validar } from "@/lib/archivos";
import { deBogota, edad } from "@/lib/fechas";
import { huecos } from "@/lib/huecos";
import { esquemaReserva } from "@/lib/reservas";
import { servidoresIce } from "@/lib/sala";
import { cifrarArchivo, descifrarArchivo } from "../../scripts/cifra-respaldo";

describe("cifrado en reposo", () => {
  it("descifra lo suyo y rechaza otro contexto, otra llave y datos alterados", () => {
    const c = cifrar("dolor de cabeza", "cita:1:motivo");
    expect(c).not.toContain("dolor"); expect(descifrar(c, "cita:1:motivo")).toBe("dolor de cabeza");
    expect(() => descifrar(c, "cita:2:motivo")).toThrow();
    const b = Buffer.from(c, "base64"); b[b.length - 1] ^= 1; expect(() => descifrar(b.toString("base64"), "cita:1:motivo")).toThrow();
    const antes = process.env.LLAVE_DATOS; process.env.LLAVE_DATOS = Buffer.alloc(32, 8).toString("base64"); expect(() => descifrar(c, "cita:1:motivo")).toThrow(); process.env.LLAVE_DATOS = antes;
  });
  it("el respaldo alterado o con otra clave no se abre", async () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "r-")), f = (n: string) => path.join(d, n);
    fs.writeFileSync(f("a"), "contenido".repeat(9000)); await cifrarArchivo(f("a"), f("b")); await descifrarArchivo(f("b"), f("c"));
    expect(fs.readFileSync(f("c")).equals(fs.readFileSync(f("a")))).toBe(true);
    const x = fs.readFileSync(f("b")); x[500] ^= 1; fs.writeFileSync(f("mal"), x); await expect(descifrarArchivo(f("mal"), f("d"))).rejects.toThrow("dañado"); expect(fs.existsSync(f("d"))).toBe(false);
  });
});
describe("agenda", () => {
  const reglas = { duracionMin: 30, entreCitasMin: 10, maximoDiario: 8, anticipacionHoras: 0, ventanaDias: 0 }, ahora = deBogota("2026-03-02", 6 * 60); // lunes
  const horario = [{ dia: 1, desdeMin: 480, hastaMin: 600 }, { dia: 1, desdeMin: 840, hastaMin: 920 }];
  const h = (x: Partial<Parameters<typeof huecos>[0]> = {}) => huecos({ reglas, horario, bloqueos: [], ocupados: [], ahora, ...x }).map((d) => (d.getTime() - deBogota("2026-03-02").getTime()) / 60_000);
  it("respeta franjas, descanso y tiempo entre citas", () => expect(h()).toEqual([480, 520, 560, 840, 880]));
  it("quita lo ocupado y lo bloqueado", () => { expect(h({ ocupados: [{ inicio: deBogota("2026-03-02", 520), hasta: deBogota("2026-03-02", 560) }] })).toEqual([480, 560, 840, 880]); expect(h({ bloqueos: [{ inicio: deBogota("2026-03-02"), hasta: deBogota("2026-03-02", 1440) }] })).toEqual([]); });
  it("respeta el máximo diario y la anticipación", () => { expect(h({ reglas: { ...reglas, maximoDiario: 1 }, ocupados: [{ inicio: deBogota("2026-03-02", 480), hasta: deBogota("2026-03-02", 520) }] })).toEqual([]); expect(h({ reglas: { ...reglas, anticipacionHoras: 5 } })).toEqual([840, 880]); });
  it("calcula la edad en Bogotá", () => { expect(edad("2008-03-03", "2026-03-02")).toBe(17); expect(edad("2008-03-02", "2026-03-02")).toBe(18); });
});
describe("archivos", () => {
  const pdf = Buffer.from("%PDF-1.7\nhola\n%%EOF");
  it("decide por contenido, no por nombre", () => { expect(tipoReal(pdf)).toBe("application/pdf"); expect(tipoReal(Buffer.from("<script>alert(1)</script>"))).toBeNull(); expect(tipoReal(Buffer.from("MZ....%PDF-%%EOF"))).toBeNull(); });
  it("rechaza tamaño, tipo y código", () => { expect(() => validar(Buffer.from("texto"), "comprobante")).toThrow(); expect(() => validar(Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(20)]), "documento")).toThrow(); expect(() => validar(Buffer.concat([pdf, Buffer.alloc(11 * 1024 * 1024), Buffer.from("%%EOF")]), "documento")).toThrow(); expect(() => validar(Buffer.from("%PDF-1.7 /JavaScript (x) %%EOF"), "documento")).toThrow("ejecutable"); expect(validar(pdf, "documento")).toBe("application/pdf"); });
});
describe("reserva", () => {
  const d = { inicio: new Date().toISOString(), tipoDocumento: "TI", documento: "1.234.567", nombres: "Ana", apellidos: "Ficticia", nacimiento: "2015-01-01", celular: "+57 300 000 0000", correo: "A@Ejemplo.test", motivo: "Motivo de prueba", versionConsentimiento: "x", consentimiento: "si", autorizaDatos: "si", noUrgencia: "si" };
  const rep = { repNombre: "Representante Ficticio", repTipoDocumento: "CC", repDocumento: "88112233", repParentesco: "Madre" };
  it("un menor necesita representante y asentimiento", () => { const r = esquemaReserva.safeParse(d); expect(r.success).toBe(false); expect(r.error!.issues.map((i) => i.path[0])).toEqual(expect.arrayContaining(["repNombre", "repDocumento", "asentimiento"])); expect(esquemaReserva.safeParse({ ...d, ...rep, asentimiento: "no_comprende" }).success).toBe(false); expect(esquemaReserva.safeParse({ ...d, ...rep, asentimiento: "si" }).success).toBe(true); });
  it("normaliza y exige las dos aceptaciones por separado", () => { const r = esquemaReserva.parse({ ...d, ...rep, asentimiento: "si" }); expect(r).toMatchObject({ documento: "1234567", celular: "3000000000", correo: "a@ejemplo.test" }); for (const k of ["consentimiento", "autorizaDatos", "noUrgencia"]) expect(esquemaReserva.safeParse({ ...d, ...rep, asentimiento: "si", [k]: undefined }).success).toBe(false); });
});
it("las credenciales TURN vencen en 10 minutos y llevan la firma de coturn", () => {
  const t = servidoresIce("abc")[1] as { username: string; credential: string }, vence = Number(t.username.split(":")[0]) - Date.now() / 1000;
  expect(vence).toBeGreaterThan(590); expect(vence).toBeLessThanOrEqual(600);
  expect(t.credential).toBe(createHmac("sha1", "secreto-de-prueba").update(t.username).digest("base64"));
});
