import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { leerHorario, leerProfesionales, paginas } from "./armar.mjs";
import { atiende, hora, primeras, proximos } from "./sitio/agenda.js";

const html = readFileSync(new URL("./sitio/index.html", import.meta.url), "utf8");
const leer = (l) => leerProfesionales(l, "2026-12-25");
const todas = (l, o) => paginas(html, leer(l).profesionales, o);
const armar = (l, o) => todas(l, o)[""];
const ANA = "Ana Ficticia | Médica general | 001 | +57 300 000 0001 | 50000";
const LUIS = "Luis <$&> | Psicólogo | 002 | 573000000002 | 1080000";
const perfiles = (l) => { const { "": _, publicar: __, ...resto } = todas(l); return Object.values(resto); };

test("sin ningún profesional válido no se vende nada", () => {
  for (const l of ["", " \n ", "Ana Ficticia | Médica | 001 | 573000000001", "Ana Ficticia | Médica | | 573000000001 | 50000", "Ana Ficticia | Médica | 001 | 3000000001 | 50000", "Ana Ficticia | Médica | 001 | 573000000001 | 50.00", "Ana Ficticia | Médica | 001 | 573000000001 | 0", `${ANA} | hasta: 2026-12-24`]) {
    const p = armar(l);
    assert.match(p, /Todavía no se pueden pedir consultas/);
    assert.doesNotMatch(p, /wa\.me|\{\{|undefined/);
    assert.deepEqual(perfiles(l), []);
  }
});

test("tablero: una foto por profesional, en orden, y cada una abre su perfil", () => {
  const t = todas(`${ANA}\r\n\n${LUIS}\n${ANA}`), fotos = t[""].match(/<li class="anuncio".*?<\/li>/gs);
  assert.deepEqual(Object.keys(t), ["", "publicar", "ana-ficticia", "luis", "ana-ficticia-2"]);
  assert.deepEqual(fotos.map((x) => /href="\/(.+?)\/"/.exec(x)[1]), ["ana-ficticia", "luis", "ana-ficticia-2"]);
  assert.ok(fotos[0].includes("$50.000 COP") && fotos[0].includes('class="foto"'));
  assert.doesNotMatch(t[""], /wa\.me/);
  assert.match(t[""], /class="buscar"/);
  assert.doesNotMatch(armar(ANA), /class="buscar"/);
});

test("perfil: solo su número, su precio y su dirección", () => {
  const [ana, luis] = perfiles(`${ANA}\n${LUIS}`);
  for (const x of ["Ana Ficticia</h1>", "$50.000 COP", "wa.me/573000000001?text=Hola", "con%20Ana%20Ficticia", 'rel="canonical" href="https://telemedicina.historiasclinicas.net/ana-ficticia/"', 'href="/"']) assert.ok(ana.includes(x), x);
  assert.ok(!ana.includes("573000000002"));
  for (const x of ["Luis &#60;$&#38;&#62;</h1>", "Registro 002", "$1.080.000 COP", "wa.me/573000000002?text=Hola"]) assert.ok(luis.includes(x), x);
});

test("abierta: dice que es pagado, sin inventar opiniones ni recomendar", () => {
  for (const p of Object.values(todas(ANA))) {
  assert.match(p, /pagan por aparecer aquí; no es una recomendación/);
  assert.match(p, /te devuelve el dinero/);
  assert.match(p, /href="tel:123"/);
  assert.match(p, /Google Meet/);
  assert.doesNotMatch(p, /opiniones|estrellas|Todavía no se|en preparación|\{\{|undefined/i);
  }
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
  assert.doesNotMatch(Object.values(paginas(html, malos.profesionales)).join(""), /data-horario/);
});

test("la foto con el nombre de la persona sale sola", () => {
  assert.match(armar("Santiago Polo | Médico general | 001 | 573000000001 | 50000"), /src="\/fotos\/santiago-polo\.jpg"/);
  assert.doesNotMatch(armar(ANA), /<img class="foto"/);
});

test("el precio se entiende con o sin puntos y signo", () => {
  for (const x of ["69999", "69.999", "$69.999", "$ 69.999"]) assert.equal(leer(`Ana | Médica | 001 | 573000000001 | ${x}`).profesionales[0]?.precio, "69999", x);
  assert.equal(leer("Ana | Médica | 001 | 573000000001 | 1.080.000").profesionales[0].precio, "1080000");
  for (const x of ["69,999", "69.99", "69.9999", "1.08.000", "0.500", "gratis"]) assert.equal(leer(`Ana | Médica | 001 | 573000000001 | ${x}`).profesionales.length, 0, x);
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
  const todoElDia = proximos(leerHorario("lun-dom 0-24"), 30, viernes("22:15"));
  assert.deepEqual([primeras(todoElDia[0]), primeras(todoElDia[1])], [[1410], [420, 450, 480, 510]]);
  assert.deepEqual(primeras(proximos(leerHorario("sab 1-3"), 60, viernes("08:00"))[1]), [60, 120]);
  assert.deepEqual([hora(0), hora(720), hora(810)], ["12:00 a. m.", "12:00 p. m.", "1:30 p. m."]);
});

test("anuncio: viene con la compra del token y solo se paga allá", () => {
  const { publicar } = todas("");
  assert.match(publicar, /\$149\.999 COP<\/b>, un solo pago por Wompi/);
  assert.match(publicar, /class="boton" href="https:\/\/www\.historiasclinicas\.net\/"/);
  assert.match(publicar, /wa\.me\/573128096020\?text=Hola/);
  assert.doesNotMatch(publicar, /\{\{|undefined|al mes/);
  assert.match(armar(""), /href="\/publicar\/"/);
  const otro = todas(ANA, { contacto: "573000000009", plan: "390.000" }).publicar;
  assert.match(otro, /\$390\.000 COP/);
  assert.match(otro, /wa\.me\/573000000009\?/);
  assert.equal(leer("Publicar | Médica | 001 | 573000000001 | 50000").profesionales.length, 1);
  assert.ok(todas("Publicar | Médica | 001 | 573000000001 | 50000")["publicar-2"]);
});

test("solo código y recursos propios, sin formularios", () => {
  const p = perfiles(ANA)[0];
  assert.match(html, /default-src 'none'; script-src 'self';/);
  assert.match(html, /form-action 'none'/);
  assert.deepEqual(p.match(/<script\b[^>]*>/g), ['<script type="module" src="/agenda.js">']);
  assert.doesNotMatch(p, /<form\b|\son\w+=/);
  assert.doesNotMatch(readFileSync(new URL("./sitio/agenda.js", import.meta.url), "utf8"), /fetch|XMLHttp|localStorage|cookie|innerHTML/);
  assert.match(html, /rel="canonical" href="https:\/\/telemedicina\.historiasclinicas\.net\/\{\{RUTA\}\}"/);
  const recursos = [...html.matchAll(/(?:src="|url\(|<link rel="(?:icon|preload)" href=")([^")]+)/g)].map((m) => m[1]);
  assert.ok(recursos.length >= 6);
  for (const x of recursos) assert.ok(existsSync(new URL(`./sitio${x}`, import.meta.url)), x);
});
