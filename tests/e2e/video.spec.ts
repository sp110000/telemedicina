import { execFileSync } from "node:child_process";
import { expect, test } from "@playwright/test";
import { citaLista, espiar, estado, prepararse, recibe, despejar } from "./ayudas";
const TURN = process.env.TURN_CONTENEDOR || "tm-turn", docker = (...a: string[]) => execFileSync("docker", a, { stdio: "pipe" });

test.beforeEach(despejar);
test("solo por TURN, y se recupera después de cortar la red", async ({ browser }) => {
  test.setTimeout(240_000);
  const ca = await browser.newContext({ storageState: estado("admin") }), cm = await browser.newContext({ storageState: estado("medico") });
  await espiar(cm, true);
  const { id, ctx, p } = await citaLista(browser, await ca.newPage()); await espiar(ctx, true);
  const m = await cm.newPage();
  await prepararse(p, id);
  await m.goto(`/medico/citas/${id}`); await m.getByRole("button", { name: "Abrir la videollamada" }).click(); await m.getByRole("button", { name: "Admitir al paciente" }).click();
  const [a, b] = await Promise.all([recibe(p), recibe(m)]);
  for (const x of [a, b]) expect([x.tipo, x.remoto]).toEqual(["relay", "relay"]);
  console.log("relay", a, b);
  // Corte: el paciente pierde internet y el TURN pierde todas sus sesiones.
  await ctx.setOffline(true); docker("stop", "-t", "0", TURN);
  try {
    await Promise.all([p, m].map((x) => expect(x.locator("[data-fase=reconectando]")).toBeVisible({ timeout: 30_000 })));
    await expect(m.getByText("La llamada no se recupera.")).toBeVisible({ timeout: 30_000 });
    await m.getByRole("alert").getByRole("button", { name: "Ver el celular" }).click(); await expect(m.getByRole("link", { name: "Llamar al 3000000000" })).toBeVisible();
  } finally { docker("start", TURN); await ctx.setOffline(false); }
  const t = Date.now(), [c, d] = await Promise.all([recibe(p, 60_000), recibe(m, 60_000)]);
  console.log(`recuperada en ${Math.round((Date.now() - t) / 1000)} s`, c.tipo, d.tipo);
  for (const x of [c, d]) expect([x.tipo, x.remoto]).toEqual(["relay", "relay"]);
  await expect(m.getByText("La llamada no se recupera.")).toBeHidden();
  // Recargar la página de cualquiera de los dos también vuelve a conectar, sin pedir que lo admitan otra vez.
  await p.reload(); await Promise.all([recibe(p), recibe(m)]);
  await m.reload(); await m.getByRole("button", { name: "Abrir la videollamada" }).click(); await Promise.all([recibe(p), recibe(m)]);
  // Solo audio y bajo consumo
  await p.getByRole("button", { name: "Solo audio" }).click(); await expect(m.getByText("tiene la cámara apagada")).toBeVisible();
  for (const x of [ca, cm, ctx]) await x.close();
});
test("el médico reprograma sin otro cobro y la sala se cierra", async ({ browser }) => {
  const ca = await browser.newContext({ storageState: estado("admin") }), cm = await browser.newContext({ storageState: estado("medico") }), a = await ca.newPage(), m = await cm.newPage();
  const { id, ctx, p } = await citaLista(browser, a); await prepararse(p, id);
  await m.goto(`/medico/citas/${id}`); await m.getByText("Reprogramar sin otro cobro").click(); await m.locator(".dias button").nth(1).click(); await m.locator(".horas label").nth(5).click(); await m.getByRole("button", { name: "Cambiar el horario" }).click();
  await expect(m.getByText("Cita reprogramada sin otro cobro.")).toBeVisible();
  await expect(p.getByText("La cita cambió de horario.")).toBeVisible(); await p.waitForURL(`**/mi/citas/${id}`); await expect(p.getByText("Confirmada")).toBeVisible();
  for (const x of [ca, cm, ctx]) await x.close();
});
// Solo contra Docker Compose: APP_CONTENEDOR=<contenedor de la aplicación>.
test("la llamada sobrevive a un reinicio del servidor", async ({ browser }) => {
  test.skip(!process.env.APP_CONTENEDOR, "requiere APP_CONTENEDOR");
  const ca = await browser.newContext({ storageState: estado("admin") }), cm = await browser.newContext({ storageState: estado("medico") }); await espiar(cm);
  const { id, ctx, p } = await citaLista(browser, await ca.newPage()); await espiar(ctx); const m = await cm.newPage(); await prepararse(p, id);
  await m.goto(`/medico/citas/${id}`); await m.getByRole("button", { name: "Abrir la videollamada" }).click(); await m.getByRole("button", { name: "Admitir al paciente" }).click(); await Promise.all([recibe(p), recibe(m)]);
  docker("restart", process.env.APP_CONTENEDOR!); await Promise.all([recibe(p), recibe(m)]);
  await expect(async () => { await m.getByRole("button", { name: /^(Silenciar|Activar micrófono)$/ }).click(); await expect(p.getByText("tiene el micrófono en silencio")).toBeVisible({ timeout: 3000 }); }).toPass({ timeout: 40_000 }); // la señalización volvió
  for (const x of [ca, cm, ctx]) await x.close();
});
