import { randomUUID } from "node:crypto";
import fs from "node:fs";
import { expect, test, type BrowserContext } from "@playwright/test";
import { bd, citaLista, estado, pdf, persona, PNG, prepararse, referencia, reservar, subirComprobante, despejar } from "./ayudas";

const ws = (c: BrowserContext, cita: string, rol: string) => c.newPage().then(async (p) => { await p.goto("/consentimiento"); const r = await p.evaluate(([cita, rol]) => new Promise<string>((si) => { const w = new WebSocket(`${location.origin.replace("http", "ws")}/ws?rol=${rol}&cita=${cita}&par=${crypto.randomUUID()}`); w.onmessage = () => { si("abierta"); w.close(); }; w.onerror = () => si("rechazada"); }), [cita, rol]); await p.close(); return r; });

test.beforeEach(despejar);
test("cambiar identificadores no abre nada ajeno", async ({ browser }) => {
  test.setTimeout(180_000);
  const ca = await browser.newContext({ storageState: estado("admin") }), cm = await browser.newContext({ storageState: estado("medico") }), nadie = await browser.newContext(), a = await ca.newPage(), m = await cm.newPage();
  const A = await citaLista(browser, a), cb = await browser.newContext(), pb = await cb.newPage(); await reservar(pb, persona(), { indice: 6 });
  await prepararse(A.p, A.id);
  await m.goto(`/medico/citas/${A.id}`); await m.getByRole("button", { name: "Abrir la videollamada" }).click(); await m.getByRole("button", { name: "Admitir al paciente" }).click();
  await expect(m.getByRole("button", { name: "Cerrar la consulta" })).toBeVisible();
  await m.getByLabel("Nombre del documento").fill("Resumen de la consulta"); await m.getByLabel("PDF").setInputFiles({ name: "x.pdf", mimeType: "application/pdf", buffer: await pdf() }); await m.getByRole("button", { name: "Entregar al paciente" }).click(); await expect(m.getByText("Documento entregado.")).toBeVisible();
  const { doc, comp } = (await bd.query("select d.archivo_id doc, p.comprobante_archivo_id comp from documento d join pago p using (cita_id) where cita_id=$1", [A.id])).rows[0];
  const e = async (c: BrowserContext, u: string) => { const r = await c.request.get(u, { maxRedirects: 0 }); return r.status(); };
  // Dueños
  expect(await e(A.ctx, `/api/archivos/${doc}`)).toBe(200); expect(await e(A.ctx, `/api/archivos/${comp}`)).toBe(200); expect(await e(cm, `/api/archivos/${doc}`)).toBe(200); expect(await e(ca, `/api/archivos/${comp}`)).toBe(200);
  // El archivo que lee el consultorio: mismos nombres de campo que su lector
  expect(await (await cm.request.get(`/api/citas/${A.id}/paciente`)).json()).toMatchObject({ formato: "historiasclinicas.net/telemedicina-paciente", version: 1, paciente: { nombres: "Paciente", primerApellido: "Sintético", tipoDocumento: "CC", fechaNacimiento: "1990-05-20", telefono: "3000000000", contactoEmergencia: "Contacto Ficticio · 3000000001" } });
  // Otro paciente y un visitante
  for (const c of [cb, nadie]) for (const u of [`/api/archivos/${doc}`, `/api/archivos/${comp}`, `/api/citas/${A.id}/paciente`]) expect(await e(c, u), u).toBe(404);
  for (const u of ["", "/control", "/sala", "/preparar"]) expect([404, 307]).toContain(await e(cb, `/mi/citas/${A.id}${u}`));
  await pb.goto(`/mi/citas/${A.id}`); await expect(pb.getByText("No encontramos esta página")).toBeVisible();
  expect(await ws(cb, A.id, "paciente")).toBe("rechazada"); expect(await ws(cb, A.id, "medico")).toBe("rechazada"); expect(await ws(nadie, A.id, "paciente")).toBe("rechazada");
  // El administrador ve reservas y pagos, no contenido clínico
  expect(await e(ca, `/api/archivos/${doc}`)).toBe(404); expect(await e(ca, `/api/citas/${A.id}/paciente`)).toBe(404); expect(await e(ca, `/medico/citas/${A.id}`)).toBe(307); expect(await ws(ca, A.id, "medico")).toBe("rechazada");
  for (const u of ["/admin", "/admin/reservas", "/admin/auditoria"]) expect(await (await ca.request.get(u)).text()).not.toContain("4711");
  // Un médico no ve la consulta de otro
  const u = (await bd.query("select id from \"user\" where email='admin@ejemplo.test'")).rows[0].id, mid = randomUUID();
  await bd.query("update \"user\" set role='medico' where id=$1", [u]); await bd.query("insert into medico (id,user_id,slug,nombre,activo) values ($1,$2,$1,'Otro',false)", [mid, u]);
  try { expect(await e(ca, `/medico/citas/${A.id}`)).toBe(404); expect(await e(ca, `/api/archivos/${doc}`)).toBe(404); expect(await e(ca, `/api/archivos/${comp}`)).toBe(404); expect(await e(ca, `/api/citas/${A.id}/paciente`)).toBe(404); expect(await ws(ca, A.id, "medico")).toBe("rechazada"); expect(await e(ca, "/admin")).toBe(307); }
  finally { await bd.query("delete from medico where id=$1", [mid]); await bd.query("update \"user\" set role='admin' where id=$1", [u]); }
  // Repetir la acción de otro con la sesión propia no la ejecuta
  await A.p.goto(`/mi/citas/${A.id}`); A.p.on("dialog", (d) => d.accept());
  let copia: { url: string; headers: Record<string, string>; data: Buffer } | undefined;
  await A.p.route("**/mi/citas/**", async (r) => { const q = r.request(); if (q.method() !== "POST") return r.fallback(); copia = { url: q.url(), headers: await q.allHeaders(), data: q.postDataBuffer()! }; await r.abort(); });
  await A.p.getByRole("button", { name: "Revocar" }).click(); await expect.poll(() => !!copia).toBe(true);
  const h = Object.fromEntries(Object.entries(copia!.headers).filter(([k]) => !k.startsWith(":") && !["cookie", "content-length", "host"].includes(k)));
  await cb.request.post(copia!.url, { headers: h, data: copia!.data, maxRedirects: 0 });
  expect((await bd.query("select revocado_en from consentimiento where cita_id=$1", [A.id])).rows[0].revocado_en).toBeNull();
  await A.ctx.request.post(copia!.url, { headers: h, data: copia!.data, maxRedirects: 0 }); // con su dueño sí funciona
  expect((await bd.query("select revocado_en from consentimiento where cita_id=$1", [A.id])).rows[0].revocado_en).not.toBeNull();
  expect(await ws(A.ctx, A.id, "paciente")).toBe("rechazada"); // revocado: la sala ya no abre
  // Vistas y descargas auditadas
  const acc = (await bd.query("select distinct accion from auditoria where entidad_id = any($1)", [[A.id, doc, comp]])).rows.map((r) => r.accion);
  expect(acc).toEqual(expect.arrayContaining(["cita.ver", "documento.descargar", "comprobante.descargar", "sala.admitir", "sala.ingresar", "consentimiento.aceptar", "consentimiento.revocar", "documento.entregar"]));
  for (const c of [ca, cm, cb, nadie, A.ctx]) await c.close();
});
test("dos personas piden el mismo horario a la vez y solo una lo obtiene", async ({ browser }) => {
  const cs = await Promise.all([1, 2].map(() => browser.newContext())), ps = await Promise.all(cs.map((c) => c.newPage()));
  const llenar = async (p: (typeof ps)[number]) => { const d = persona(); await p.goto("/reservar"); await p.locator(".dias button").nth(1).click(); await p.locator(".horas label").nth(8).click(); for (const [k, v] of [["Nombres", d.nombres], ["Apellidos", d.apellidos], ["Número de documento", d.documento], ["Fecha de nacimiento", d.nacimiento], ["Celular", d.celular], ["Correo", d.correo], ["Motivo de la consulta", "Motivo de prueba"]]) await p.getByLabel(k).fill(v); for (const x of await p.getByRole("checkbox").all()) await x.check(); };
  for (const p of ps) await llenar(p);
  await Promise.all(ps.map((p) => p.getByRole("button", { name: "Reservar", exact: true }).click()));
  await Promise.all(ps.map((p) => expect(p.getByText("Falta el pago").or(p.getByRole("alert").filter({ hasText: /horario/ }))).toBeVisible()));
  const ok = (await Promise.all(ps.map((p) => p.getByText("Falta el pago").count()))).filter(Boolean).length; expect(ok).toBe(1);
  const perdio = ps.find((p) => p.url().endsWith("/reservar"))!; await expect(perdio.getByLabel("Nombres")).toHaveValue("Paciente"); // no pierde lo escrito
  for (const c of cs) await c.close();
});
test("webhook: falso, con otro monto y duplicado", async ({ page, request }) => {
  const { createHash } = await import("node:crypto");
  const id = await reservar(page, persona(), { indice: 9 }), ref = await referencia(id);
  const aviso = (monto: number, tx = randomUUID()) => { const t = { id: tx, status: "APPROVED", reference: ref, amount_in_cents: monto, currency: "COP" }; return { event: "transaction.updated", data: { transaction: t }, signature: { properties: ["transaction.id", "transaction.status", "transaction.amount_in_cents"], checksum: createHash("sha256").update(`${t.id}${t.status}${monto}1simulado-WOMPI_EVENTS_SECRET`).digest("hex") }, timestamp: 1 }; };
  const post = async (d: object) => { const r = await request.post("/api/pagos/wompi", { data: d }); return [r.status(), (await r.json()).resultado]; };
  const est = async () => (await bd.query("select estado from cita where id=$1", [id])).rows[0].estado;
  const falso = aviso(5_000_000); falso.signature.checksum = "a".repeat(64); expect((await post(falso))[0]).toBe(401);
  expect(await post(aviso(100))).toEqual([200, "monto_invalido"]); expect(await est()).toBe("pendiente_pago");
  const bueno = aviso(5_000_000), r = await Promise.all([post(bueno), post(bueno), post(bueno)]); expect(r.map((x) => x[1]).sort()).toEqual(["aprobado", "duplicado", "duplicado"]); expect(await est()).toBe("confirmada");
});
test("pasarela simulada desde la página", async ({ page }) => {
  await reservar(page, persona(), { indice: 10 }); await page.getByRole("button", { name: "Probar el pago en línea simulado" }).click(); await page.getByRole("button", { name: "Aprobar el pago" }).click(); await expect(page.getByText("Confirmada")).toBeVisible();
});
test("el enlace del correo sirve una sola vez y no lleva datos en la dirección", async ({ page, browser }) => {
  const d = persona(); await reservar(page, d, { indice: 11 });
  const correo = () => fs.readFileSync(".correos/buzon.jsonl", "utf8").trim().split("\n").map((x) => JSON.parse(x)).filter((x) => x.para === d.correo);
  const [c] = correo(); expect(c.texto).not.toContain("4711"); expect(c.asunto).toContain("[Demostración]");
  const url = c.texto.match(/http\S+#t=\S+/)[0], c1 = await browser.newContext(), p1 = await c1.newPage();
  await p1.goto(url); await p1.getByRole("button", { name: "Entrar" }).click(); await p1.waitForURL("**/mi"); await expect(p1.getByText("Falta el pago")).toBeVisible();
  const p2 = await (await browser.newContext()).newPage(); await p2.goto(url); await p2.getByRole("button", { name: "Entrar" }).click(); await expect(p2.getByText("ya se usó o venció")).toBeVisible();
  await p2.goto("/acceder"); await p2.getByLabel("Correo").fill("nadie@ejemplo.test"); await p2.getByRole("button", { name: "Enviarme" }).click(); await expect(p2.getByText("Si ese correo tiene citas")).toBeVisible();
});
test("archivos disfrazados, menores y límites", async ({ page, request }) => {
  await reservar(page, { ...persona(), nacimiento: `${new Date().getFullYear() - 10}-01-01` }, { indice: 12, menor: true });
  await page.getByLabel("Comprobante").setInputFiles({ name: "foto.png", mimeType: "image/png", buffer: Buffer.from("<script>1</script>") }); await page.getByRole("button", { name: "Enviar comprobante" }).click(); await expect(page.getByText("Sube una imagen JPG o PNG")).toBeVisible();
  await subirComprobante(page); expect(PNG.length).toBeGreaterThan(0);
  const r = []; for (let i = 0; i < 7; i++) r.push((await request.post("/api/auth/sign-in/email", { data: { email: "nadie@ejemplo.test", password: "incorrecta-123" }, headers: { origin: "http://localhost:3000", "x-forwarded-for": "203.0.113.9" } })).status()); expect(r).toContain(429); expect(r[0]).toBe(401);
  expect((await request.post("/api/auth/sign-up/email", { data: { email: "x@ejemplo.test", password: "clave-larga-123", name: "x" } })).ok()).toBe(false);
});
test("cabeceras y CSP", async ({ request, page }) => {
  const r = await request.get("/"), h = r.headers(); expect(h["content-security-policy"]).toMatch(/script-src 'self' 'nonce-/); expect(h["permissions-policy"]).toContain("camera=(self)"); expect(h["referrer-policy"]).toBe("no-referrer"); expect(h["x-powered-by"]).toBeUndefined();
  const externas: string[] = []; page.on("request", (q) => { if (!q.url().startsWith("http://localhost:3000") && !q.url().startsWith("data:")) externas.push(q.url()); }); await page.goto("/"); await page.goto("/reservar"); expect(externas).toEqual([]);
});
