import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { leerHorario, leerProfesionales, pagina } from "./armar.mjs";
import { atiende, hora, proximos } from "./sitio/agenda.js";

const html = readFileSync(new URL("./sitio/index.html", import.meta.url), "utf8");
const leer = (l) => leerProfesionales(l, "2026-12-25");
const armar = (l, o) => pagina(html, leer(l).profesionales, o);
const ANA = "Ana Ficticia | Médica general | 001 | +57 300 000 0001 | 50000";
const LUIS = "Luis <$&> | Psicólogo | 002 | 573000000002 | 1080000";
const tarjetas = (p) => p.match(/<article class="persona".*?<\/article>/gs) ?? [];

test("sin ningún profesional válido no se vende nada", () => {
  for (const l of ["", " \n ", "Ana Ficticia | Médica | 001 | 573000000001", "Ana Ficticia | Médica | | 573000000001 | 50000", "Ana Ficticia | Médica | 001 | 3000000001 | 50000", "Ana Ficticia | Médica | 001 | 573000000001 | $50.000", "Ana Ficticia | Médica | 001 | 573000000001 | 0", `${ANA} | hasta: 2026-12-24`]) {
    const p = armar(l);
    assert.match(p, /Todavía no se pueden pedir consultas/);
    assert.doesNotMatch(p, /wa\.me|\{\{|undefined/);
  }
});

test("varios: cada uno con su número, su precio y en orden", () => {
  const f = tarjetas(armar(`${ANA}\r\n\n${LUIS}\n`));
  assert.equal(f.length, 2);
  for (const x of ["Ana Ficticia</h2>", "$50.000 COP", "wa.me/573000000001?text=Hola", "con%20Ana%20Ficticia"]) assert.ok(f[0].includes(x), x);
  assert.ok(!f[0].includes("573000000002"));
  for (const x of ["Luis &#60;$&#38;&#62;</h2>", "Registro 002", "$1.080.000 COP", "wa.me/573000000002?text=Hola"]) assert.ok(f[1].includes(x), x);
  assert.match(armar(`${ANA}\n${LUIS}`), /class="buscar"/);
  assert.doesNotMatch(armar(ANA), /class="buscar"/);
});

test("abierta: dice que es pagado, sin inventar opiniones ni recomendar", () => {
  const p = armar(ANA);
  assert.match(p, /pagan por aparecer aquí; no es una recomendación/);
  assert.match(p, /te devuelve el dinero/);
  assert.match(p, /href="tel:123"/);
  assert.match(p, /Google Meet/);
  assert.doesNotMatch(p, /opiniones|estrellas|Todavía no se|en preparación|\{\{|undefined/i);
});

test("una línea mala se avisa sin mostrarla y no tumba a las demás; la de títulos se ignora", () => {
  const r = leer(`Nombre completo | Profesión | Registro | WhatsApp | Precio\n${ANA}\nMal escrito\n${LUIS}`);
  assert.equal(r.profesionales.length, 2);
  assert.equal(r.avisos.length, 1);
  assert.match(r.avisos[0], /línea 3/);
  assert.doesNotMatch(r.avisos[0], /Mal escrito/);
});

test("datos opcionales: los malos se dejan por fuera con aviso; el plan vence al día siguiente", () => {
  const r = leer(`${ANA} | horario: lun-vie 8-12 | duración: 20 | sobre: Texto: con dos puntos | hasta: 2026-12-25`);
  assert.deepEqual(r.avisos, []);
  assert.equal(r.profesionales[0].duracion, 20);
  assert.equal(r.profesionales[0].sobre, "Texto: con dos puntos");
  const malos = leer(`${ANA} | horario: siempre | duracion: 5 | foto: ../x.png | hasta: 2026-02-31 | constructor: x | suelto`);
  assert.equal(malos.profesionales.length, 1);
  assert.equal(malos.avisos.length, 6);
  assert.doesNotMatch(tarjetas(pagina(html, malos.profesionales))[0], /data-horario/);
});

test("horarios", () => {
  const h = leerHorario("lun-vie 8-12 14-18:30; sáb 9-11");
  assert.deepEqual(h[1], [[480, 720], [840, 1110]]);
  assert.deepEqual(h[6], [[540, 660]]);
  assert.deepEqual(h[0], []);
  assert.deepEqual(leerHorario("vie-dom 8-9").map((d) => d.length), [1, 0, 0, 0, 0, 1, 1]);
  for (const x of ["", "lun", "lun 12-8", "lun 8-25", "xyz 8-9", "lun 8-10 9-11", "lun-mar-mie 8-9", "lun 8"]) assert.equal(leerHorario(x), null, x);
});

test("disponible y próximas horas, siempre en hora de Colombia", () => {
  const h = leerHorario("vie 8-10; lun 8-9"), viernes = (x) => Date.parse(`2026-12-25T${x}:00-05:00`);
  assert.ok(atiende(h, viernes("08:00")) && atiende(h, viernes("09:59")));
  assert.ok(!atiende(h, viernes("07:59")) && !atiende(h, viernes("10:00")));
  // Las 11 p. m. del jueves en Colombia ya son viernes en UTC
  assert.ok(!atiende(leerHorario("vie 4-5"), Date.parse("2026-12-24T23:30:00-05:00")));
  const d = proximos(h, 30, viernes("07:45"));
  assert.deepEqual(d[0], { nombre: "hoy", fecha: "25 dic", horas: [540, 570] });
  assert.deepEqual(d[1].horas, []);
  assert.deepEqual([d[3].nombre, d[3].fecha, d[3].horas], ["lunes", "28 dic", [480, 510]]);
  assert.deepEqual([hora(0), hora(720), hora(810)], ["12:00 a. m.", "12:00 p. m.", "1:30 p. m."]);
});

test("oferta a profesionales: precio y WhatsApp solo si están configurados", () => {
  assert.match(armar(ANA), /href="https:\/\/academia\.historiasclinicas\.net\/contacto">Publicar mi perfil</);
  assert.doesNotMatch(armar(ANA), /al mes/);
  const p = armar(ANA, { contacto: "573000000009", plan: "30000" });
  assert.match(p, /Publicar mi perfil: \$30\.000 COP al mes/);
  assert.match(p, /href="https:\/\/wa\.me\/573000000009\?text=/);
});

test("solo código y recursos propios, sin formularios", () => {
  const p = armar(ANA);
  assert.match(html, /default-src 'none'; script-src 'self';/);
  assert.match(html, /form-action 'none'/);
  assert.deepEqual(p.match(/<script\b[^>]*>/g), ['<script type="module" src="agenda.js">']);
  assert.doesNotMatch(p, /<form\b|\son\w+=/);
  assert.doesNotMatch(readFileSync(new URL("./sitio/agenda.js", import.meta.url), "utf8"), /fetch|XMLHttp|localStorage|cookie|innerHTML/);
  assert.match(html, /rel="canonical" href="https:\/\/telemedicina\.historiasclinicas\.net\/"/);
  const recursos = [...html.matchAll(/(?:src="|url\(|<link rel="(?:icon|preload)" href=")([^")]+)/g)].map((m) => m[1]);
  assert.ok(recursos.length >= 6);
  for (const x of recursos) assert.ok(existsSync(new URL(`./sitio/${x}`, import.meta.url)), x);
});
