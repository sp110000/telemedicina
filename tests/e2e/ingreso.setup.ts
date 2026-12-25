import { expect, test } from "@playwright/test";
import { bd, CLAVE, estado, totp } from "./ayudas";
for (const [rol, correo] of [["medico", "medico@ejemplo.test"], ["admin", "admin@ejemplo.test"]] as const) {
  test(`el ${rol} no pasa sin verificación en dos pasos y la activa`, async ({ page }) => {
    await bd.query("delete from two_factor where user_id=(select id from \"user\" where email=$1)", [correo]);
    await bd.query("update \"user\" set two_factor_enabled=false where email=$1", [correo]);
    await bd.query("delete from rate_limit");
    await page.goto("/ingresar");
    await page.getByLabel("Correo").fill(correo); await page.getByLabel("Contraseña").fill(CLAVE);
    await page.getByRole("button", { name: "Ingresar" }).click();
    await page.waitForURL("**/ingresar/activar");
    await page.goto(rol === "medico" ? "/medico/agenda" : "/admin/banco");
    await expect(page).toHaveURL(/\/ingresar\/activar$/); // sin 2FA no hay panel
    await page.getByLabel("Tu contraseña").fill(CLAVE); await page.getByRole("button", { name: "Continuar" }).click();
    const clave = (await page.locator("#clave-totp").textContent())!;
    await page.getByLabel("Código de 6 dígitos").fill(totp(clave)); await page.getByRole("button", { name: "Activar" }).click();
    await page.getByRole("link", { name: "Ya los guardé" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(rol === "medico" ? "Consultas" : "Pagos");
    // Un ingreso nuevo pide el código.
    await page.getByRole("button", { name: "Salir" }).click(); await page.waitForURL("**/");
    await page.goto("/ingresar");
    await page.getByLabel("Correo").fill(correo); await page.getByLabel("Contraseña").fill(CLAVE);
    await page.getByRole("button", { name: "Ingresar" }).click();
    await page.waitForURL("**/ingresar/dos-pasos");
    await page.getByLabel("Código de tu aplicación").fill(totp(clave)); await page.getByRole("button", { name: "Verificar" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(rol === "medico" ? "Consultas" : "Pagos");
    await page.context().storageState({ path: estado(rol) });
  });
}
