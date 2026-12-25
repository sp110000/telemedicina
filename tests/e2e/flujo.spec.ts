import fs from "node:fs";
import { expect, test } from "@playwright/test";
import { aprobar, espiar, estado, medir, pdf, prepararse, recibe, reservar, subirComprobante, bd, despejar } from "./ayudas";

test.beforeEach(despejar);
test("de la reserva al control, con dos navegadores y sin tocar la base", async ({ playwright, baseURL }) => {
  test.setTimeout(240_000);
  const o = { executablePath: test.info().project.use.launchOptions?.executablePath, args: test.info().project.use.launchOptions?.args };
  // Dos procesos de Chromium distintos: uno del paciente y otro del personal.
  const [b1, b2] = await Promise.all([playwright.chromium.launch(o), playwright.chromium.launch(o)]);
  const c = { baseURL, locale: "es-CO", timezoneId: "America/Bogota", permissions: ["camera", "microphone"] };
  const cp = await b1.newContext({ ...c, viewport: { width: 390, height: 844 } }), cm = await b2.newContext({ ...c, storageState: estado("medico"), viewport: { width: 1440, height: 900 } }), ca = await b2.newContext({ ...c, storageState: estado("admin") });
  await espiar(cp); await espiar(cm);
  const p = await cp.newPage(), m = await cm.newPage(), a = await ca.newPage();
  try {
    await p.goto("/"); await expect(p.getByText("Demostración.")).toBeVisible();
    await p.getByRole("main").getByRole("link", { name: "Reservar una consulta" }).click();
    const id = await reservar(p);
    await expect(p.getByText("Falta el pago")).toBeVisible();
    await subirComprobante(p);
    await aprobar(a, id);
    await p.reload(); await expect(p.getByText("Confirmada")).toBeVisible();
    await p.getByRole("link", { name: "Entrar a la consulta" }).click();
    await prepararse(p, id);
    await m.goto("/medico");
    await expect(m.getByRole("heading", { name: "En espera" })).toBeVisible();
    await m.goto(`/medico/citas/${id}`);
    await expect(m.getByText("Motivo sintético secreto 4711")).toBeVisible(); await expect(m.getByText("Calle Ficticia 1, Bogotá")).toBeVisible();
    await m.getByRole("button", { name: "Abrir la videollamada" }).click();
    expect((await medir(p)).cuadros).toBe(0); // nada pasa antes de admitir
    await m.getByRole("button", { name: "Admitir al paciente" }).click();
    const [rp, rm] = await Promise.all([recibe(p), recibe(m)]);
    console.log("paciente recibe", rp, "médico recibe", rm);
    // Lo que se ve en pantalla no es negro: el video remoto avanza de verdad.
    for (const x of [p, m]) expect(await x.locator("video.remoto").evaluate((v: HTMLVideoElement) => v.videoWidth > 0 && !v.paused && v.currentTime > 0)).toBe(true);
    if (process.env.CAPTURAS) { await p.screenshot({ path: `${process.env.CAPTURAS}/sala-paciente-390.png` }); await m.screenshot({ path: `${process.env.CAPTURAS}/sala-medico-1440.png` }); }
    // Chat en los dos sentidos
    await m.getByRole("button", { name: "Chat" }).click(); await m.getByLabel("Mensaje", { exact: true }).fill("Hola desde el médico"); await m.getByRole("button", { name: "Enviar" }).click();
    await p.getByRole("button", { name: "Chat (1)" }).click(); await expect(p.getByText("Hola desde el médico")).toBeVisible();
    // Silenciar y apagar la cámara se avisan al otro lado
    await p.getByRole("button", { name: "Silenciar" }).click(); await expect(m.getByText("tiene el micrófono en silencio")).toBeVisible();
    await p.getByRole("button", { name: "Activar micrófono" }).click();
    await p.getByRole("button", { name: "Apagar cámara" }).click(); await expect(m.getByText("tiene la cámara apagada")).toBeVisible();
    await p.getByRole("button", { name: "Encender cámara" }).click(); await recibe(m);
    // Notas
    await m.getByLabel("Notas temporales").fill("nota privada 8123"); await expect(m.getByText("Guardado")).toBeVisible();
    await m.getByRole("button", { name: "Vi su documento" }).click(); await expect(m.getByText("Identidad verificada", { exact: true })).toBeVisible();
    await expect(m.locator("[data-fase=conectada]")).toBeVisible(); // la llamada sigue
    // Cierre
    m.on("dialog", (d) => d.accept());
    await m.getByRole("button", { name: "Cerrar la consulta" }).click();
    await expect(m.getByText("Consulta cerrada.")).toBeVisible();
    await p.waitForURL(`**/mi/citas/${id}`); await expect(p.getByText("Terminada")).toBeVisible();
    await p.goto(`/mi/citas/${id}/sala`); await expect(p).toHaveURL(new RegExp(`/mi/citas/${id}$`)); // la sala ya no abre
    // Documento
    const original = await pdf();
    await m.getByLabel("Nombre del documento").fill("Resumen de la consulta"); await m.getByLabel("PDF").setInputFiles({ name: "r.pdf", mimeType: "application/pdf", buffer: original });
    await m.getByRole("button", { name: "Entregar al paciente" }).click(); await expect(m.getByText("Documento entregado.")).toBeVisible();
    await p.reload();
    const [bajada] = await Promise.all([p.waitForEvent("download"), p.getByRole("link", { name: "Descargar PDF" }).click()]);
    expect(fs.readFileSync(await bajada.path()).equals(original)).toBe(true);
    // Control sin volver a escribir los datos
    await p.getByRole("link", { name: "Reservar un control" }).click();
    await p.locator(".dias button").nth(1).click(); await p.locator(".horas label").nth(2).click(); await p.getByLabel("Motivo de la consulta").fill("Control sintético");
    for (const x of await p.getByRole("checkbox").all()) await x.check();
    await p.getByRole("button", { name: "Reservar", exact: true }).click();
    await p.waitForURL((u) => /\/mi\/citas\/[0-9a-f-]{36}$/.test(u.pathname) && !u.pathname.endsWith(id));
    await expect(p.getByRole("heading", { level: 1 })).toContainText("Control"); await expect(p.getByText("Confirmada")).toBeVisible();
    // Ni el motivo, ni las notas, ni el chat quedan legibles en la base.
    const fila = JSON.stringify((await bd.query("select * from cita where id=$1", [id])).rows) + JSON.stringify((await bd.query("select * from auditoria")).rows);
    for (const x of ["4711", "8123", "Calle Ficticia", "Hola desde"]) expect(fila).not.toContain(x);
  } finally { await b1.close(); await b2.close(); }
});
