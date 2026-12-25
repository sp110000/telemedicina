import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { leerProfesionales, pagina } from "./armar.mjs";

const html = readFileSync(new URL("./sitio/index.html", import.meta.url), "utf8");
const armar = (l) => pagina(html, leerProfesionales(l).profesionales);

test("sin ningún profesional válido no se vende nada", () => {
  for (const l of ["", " \n ", "Ana Ficticia | Médica | 001 | 573000000001", "Ana Ficticia | Médica | | 573000000001 | 50000", "Ana Ficticia | Médica | 001 | 3000000001 | 50000", "Ana Ficticia | Médica | 001 | 573000000001 | $50.000", "Ana Ficticia | Médica | 001 | 573000000001 | 0", "Ana Ficticia | Médica | 001 | 573000000001 | 50000 | x"]) {
    const p = armar(l);
    assert.match(p, /Todavía no se pueden pedir consultas/);
    assert.doesNotMatch(p, /wa\.me|\{\{|abierta|preparacion-->/);
  }
});

test("varios: cada uno con su número, su precio y en orden", () => {
  const f = armar("Ana Ficticia | Médica general | 001 | +57 300 000 0001 | 50000\r\n\nLuis <$&> | Psicólogo | 002 | 573000000002 | 1080000\n").match(/<li><div><h2>.*?<\/li>/g);
  assert.equal(f.length, 2);
  for (const x of ["Ana Ficticia</h2>", "$50.000 COP", "wa.me/573000000001?text=Hola", "con%20Ana%20Ficticia"]) assert.ok(f[0].includes(x), x);
  assert.ok(!f[0].includes("573000000002"));
  for (const x of ["Luis &#60;$&#38;&#62;</h2>", "Psicólogo. Registro 002", "$1.080.000 COP", "wa.me/573000000002?text=Hola"]) assert.ok(f[1].includes(x), x);
});

test("abierta: ni avisos de preparación ni «médico» para todos", () => {
  const p = armar("Luis Ficticio | Psicólogo | 002 | 573000000002 | 80000"), sinDibujo = p.replace(/<svg.*?<\/svg>/gs, "");
  assert.doesNotMatch(sinDibujo, /en preparación|Todavía no|\{\{|abierta-->|un médico|el médico/i);
  assert.match(p, /Google Meet/);
  assert.match(p, /te devuelve el dinero/);
  assert.match(p, /href="tel:123"/);
});

test("una línea mala no se publica, se avisa y no tumba a las demás", () => {
  const r = leerProfesionales("Ana Ficticia | Médica | 001 | 573000000001 | 50000\nMal escrito\nLuis Ficticio | Psicólogo | 002 | 573000000002 | 80000");
  assert.equal(r.profesionales.length, 2);
  assert.deepEqual(r.errores, [2]);
});

test("sin código, sin recursos de terceros y con todos sus archivos", () => {
  assert.match(html, /default-src 'none'/);
  assert.doesNotMatch(html, /<(form|input|button|script)\b/);
  assert.match(html, /rel="canonical" href="https:\/\/telemedicina\.historiasclinicas\.net\/"/);
  const recursos = [...html.matchAll(/(?:src="|url\(|<link rel="(?:icon|preload)" href=")([^")]+)/g)].map((m) => m[1]);
  assert.ok(recursos.length >= 5);
  for (const x of recursos) assert.ok(existsSync(new URL(`./sitio/${x}`, import.meta.url)), x);
});
