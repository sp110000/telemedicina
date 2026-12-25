import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { citaLista, estado, despejar } from "./ayudas";
const TAM = [[390, 844], [768, 1024], [1440, 900]] as const;
async function revisar(p: Page, ruta: string, fallas: string[]) {
  for (const [width, height] of TAM) {
    await p.setViewportSize({ width, height }); await p.goto(ruta); await p.waitForLoadState("networkidle");
    const sobra = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth); if (sobra > 0) fallas.push(`${ruta} ${width}: se desborda ${sobra}px`);
    const { violations } = await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
    for (const v of violations) fallas.push(`${ruta} ${width}: ${v.id} ${v.nodes.map((n) => n.target).join(" | ")}`);
    if (!(await p.getByText("Demostración.").first().isVisible())) fallas.push(`${ruta} ${width}: falta el aviso de demostración`);
    if (process.env.CAPTURAS) await p.screenshot({ path: `${process.env.CAPTURAS}/${ruta.replace(/[0-9a-f-]{36}/, "id").replace(/\W+/g, "_") || "_"}${width}.png`, fullPage: true });
  }
}
test.beforeEach(despejar);
test("axe y desbordes en 390, 768 y 1440", async ({ browser }) => {
  test.setTimeout(240_000);
  const ca = await browser.newContext({ storageState: estado("admin") }), cm = await browser.newContext({ storageState: estado("medico") }), a = await ca.newPage(), m = await cm.newPage(), A = await citaLista(browser, a), v = await (await browser.newContext()).newPage(), f: string[] = [];
  await Promise.all([
    (async () => { for (const r of ["/", "/reservar", "/acceder", "/consentimiento", "/ingresar", "/recuperar"]) await revisar(v, r, f); })(),
    (async () => { for (const r of ["/mi", `/mi/citas/${A.id}`, `/mi/citas/${A.id}/preparar`]) await revisar(A.p, r, f); })(),
    (async () => { for (const r of ["/medico", `/medico/citas/${A.id}`, "/medico/agenda", "/medico/perfil", "/medico/consentimiento"]) await revisar(m, r, f); })(),
    (async () => { for (const r of ["/admin", "/admin/reservas", "/admin/banco", "/admin/auditoria"]) await revisar(a, r, f); })(),
  ]);
  expect(f).toEqual([]);
});
