// Arma el directorio con la lista de profesionales. Sin ninguno válido, no se vende nada.
// Uso: TELEMEDICINA_PROFESIONALES="…" node pagina/armar.mjs [carpeta de salida]
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const SITIO = fileURLToPath(new URL("./sitio", import.meta.url));
const e = (x) => String(x).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const pesos = (x) => `$${x.replace(/\B(?=(\d{3})+$)/g, ".")} COP`;
const movil = (x) => { const n = x.replace(/[\s+-]/g, ""); return /^57\d{10}$/.test(n) ? n : null; };
/** «69999», «69.999» o «$ 69.999» → «69999». Otra cosa queda igual y no pasa la revisión. */
const monto = (x) => { const n = x.trim().replace(/^\$\s*/, ""); return /^\d{1,3}(\.\d{3})+$/.test(n) ? n.replaceAll(".", "") : n; };
const PRECIO = /^[1-9]\d{0,8}$/;
const llano = (x) => x.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const DIAS = ["dom", "lun", "mar", "mie", "jue", "vie", "sab"];

/** «lun-vie 8-12 14-18; sab 8:30-12» → siete listas de tramos en minutos, desde el domingo. Null si algo no se entiende. */
export function leerHorario(texto) {
  const semana = DIAS.map(() => []);
  const reloj = (x) => { const m = /^(\d{1,2})(?::([0-5]\d))?$/.exec(x), t = m && +m[1] * 60 + +(m[2] ?? 0); return m && t <= 1440 ? t : null; };
  for (const parte of llano(texto).split(";").map((x) => x.trim()).filter(Boolean)) {
    const [dias, ...tramos] = parte.split(/\s+/), [a, b = a, sobra] = dias.split("-").map((d) => DIAS.indexOf(d.slice(0, 3)));
    if (a < 0 || b < 0 || sobra !== undefined || !tramos.length) return null;
    const horas = tramos.map((t) => t.split("-").map(reloj));
    if (horas.some((h) => h.length !== 2 || h.includes(null) || h[0] >= h[1])) return null;
    for (let d = a; ; d = (d + 1) % 7) { semana[d].push(...horas); if (d === b) break; }
  }
  for (const d of semana) { d.sort((x, y) => x[0] - y[0]); if (d.some((t, i) => i && t[0] < d[i - 1][1])) return null; }
  return semana.some((d) => d.length) ? semana : null;
}

const hoyColombia = () => new Date(Date.now() - 5 * 3_600_000).toISOString().slice(0, 10);
const fechaReal = (x) => /^\d{4}-\d\d-\d\d$/.test(x) && !Number.isNaN(Date.parse(x)) && new Date(x).toISOString().startsWith(x);

const OPCIONES = {
  horario: (p, x) => (p.horario = leerHorario(x)),
  duracion: (p, x) => /^\d{2,3}$/.test(x) && +x >= 10 && +x <= 120 && (p.duracion = +x),
  foto: (p, x) => /^[\w-]+\.(jpe?g|png|webp)$/i.test(x) && existsSync(`${SITIO}/fotos/${x}`) && (p.foto = x),
  sobre: (p, x) => x.length <= 200 && (p.sobre = x),
  hasta: (p, x) => fechaReal(x) && (p.hasta = x),
};

/**
 * Una línea por persona: «Nombre | Profesión | Registro | WhatsApp | Precio» y, después, datos opcionales «clave: valor».
 * Los avisos llevan el número de línea, nunca su contenido.
 */
export function leerProfesionales(lista, hoy = hoyColombia()) {
  const profesionales = [], avisos = [];
  lista.split(/\r?\n/).forEach((linea, i) => {
    if (!linea.trim()) return;
    const [nombre, profesion, registro, numero = "", valor = "", ...extra] = linea.split("|").map((x) => x.trim()), whatsapp = movil(numero), precio = monto(valor);
    if (!nombre || !profesion || !registro || !whatsapp || !PRECIO.test(precio)) {
      if (llano(nombre) !== "nombre completo") avisos.push(`la línea ${i + 1} no se publicó: revisa los cinco primeros datos.`);
      return;
    }
    const p = { nombre, profesion, registro, whatsapp, precio, duracion: 30 };
    for (const x of extra.filter(Boolean)) {
      const [, clave = "", valor = ""] = /^([^:]+):\s*(.+)$/.exec(x) ?? [], c = llano(clave.trim());
      if (!Object.hasOwn(OPCIONES, c) || !OPCIONES[c](p, valor)) avisos.push(`línea ${i + 1}: no se entendió ${Object.hasOwn(OPCIONES, c) ? `«${c}»` : "un dato opcional"} y se dejó por fuera.`);
    }
    if (p.hasta && p.hasta < hoy) return avisos.push(`la línea ${i + 1} no se publicó: su plan venció.`);
    // Sin «foto», sirve la que se llame como la persona: ana-ficticia.jpg
    p.foto ??= ["jpg", "png", "webp"].map((x) => `${direccion(nombre)}.${x}`).find((x) => existsSync(`${SITIO}/fotos/${x}`));
    profesionales.push(p);
  });
  return { profesionales, avisos };
}

const direccion = (x) => llano(x).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "perfil";
const foto = (p, alt) => {
  if (p.foto) return `<img class="foto" src="/fotos/${p.foto}" width="800" height="800" alt="${alt}">`;
  const letras = p.nombre.split(/\s+/).filter((x) => !/\.$/.test(x)).slice(0, 2).map((x) => [...x][0].toUpperCase()).join("");
  return `<span class="foto" aria-hidden="true">${e(letras)}</span>`;
};
const agenda = (p) => (p.horario ? ` data-horario="${JSON.stringify(p.horario)}"` : "");

function anuncio(p) {
  return `<li class="anuncio" data-profesion="${e(p.profesion)}"${agenda(p)}><a href="/${p.ruta}/"><span class="marco">${foto(p, "")}<span class="estado"><span class="punto"></span><span></span></span></span><div><h2>${e(p.nombre)}</h2><p class="suave">${e(p.profesion)}</p><p><b>${pesos(p.precio)}</b></p></div></a></li>`;
}

function perfil(p) {
  const mensaje = encodeURIComponent(`Hola, quiero pedir una consulta por videollamada con ${p.nombre}. Prefiero este día y hora: `);
  return `<a class="volver" href="/">Ver todos los profesionales</a>
    <article class="persona" data-numero="${p.whatsapp}" data-nombre="${e(p.nombre)}" data-duracion="${p.duracion}"${agenda(p)}>
      ${foto(p, `Foto de ${e(p.nombre)}`)}
      <div><h1>${e(p.nombre)}</h1><p>${e(p.profesion)}</p><p class="suave">Registro ${e(p.registro)}</p>${p.sobre ? `<p class="sobre">${e(p.sobre)}</p>` : ""}
        <p class="precio"><b>${pesos(p.precio)}</b>${p.horario ? `, ${p.duracion} minutos` : " por consulta"}, por videollamada</p>
        <div class="citas"><p class="estado"><span class="punto"></span><span></span></p><a class="boton" href="https://wa.me/${p.whatsapp}?text=${mensaje}" target="_blank" rel="noopener noreferrer"><span class="punto"></span><b>Pedir cita por WhatsApp</b></a><p class="cuando">Pregúntale qué horarios tiene.</p></div>
      </div>
    </article>`;
}

function buscador(lista) {
  const profesiones = [...new Set(lista.map((p) => p.profesion))].sort((a, b) => a.localeCompare(b, "es"));
  return `<div class="buscar" role="search" hidden><input type="search" aria-label="Buscar por nombre o profesión" placeholder="Nombre o profesión"><select aria-label="Profesión"><option value="">Todas las profesiones</option>${profesiones.map((x) => `<option>${e(x)}</option>`).join("")}</select><label><input type="checkbox"> Disponibles ahora</label></div>`;
}

/** El WhatsApp que ya publica la academia y el precio del token (src/lib/precio.ts de la academia). Las variables los cambian. */
const CONTACTO = "573128096020", TOKEN = "149999";

function publicar(numero, precio) {
  const mensaje = `Hola, compré historiasclinicas.net y quiero mi anuncio en Telemedicina.

Correo con el que pagué:
Nombre completo:
Profesión:
Registro profesional:
WhatsApp para pacientes:
Precio de la consulta:
Días y horas que atiendo:

Adjunto mi foto y autorizo publicar estos datos, menos el correo.`;
  return `<div class="lema"><h1>Tu anuncio viene con historiasclinicas.net</h1><p>Compras el programa de historias clínicas y apareces aquí con tu foto, tu horario y tu WhatsApp.</p></div>
    <p class="precio"><b>${pesos(precio)}</b>, un solo pago por Wompi</p>
    <ol class="pasos">
      <li><h2>Compra historiasclinicas.net</h2><p>Ábrelo en el navegador donde vas a trabajar y pulsa «Comprar token»: la compra activa ese navegador.</p><a class="boton" href="https://www.historiasclinicas.net/">Ir a comprar</a></li>
      <li><h2>Envía tus datos</h2><p>El mensaje ya trae lo que debes llenar. Adjunta una foto cuadrada, de frente.</p><a class="boton claro" href="https://wa.me/${numero}?text=${encodeURIComponent(mensaje)}" target="_blank" rel="noopener noreferrer">Enviar por WhatsApp</a></li>
      <li><h2>Publicamos tu anuncio</h2><p>Primero verificamos el pago y tu registro profesional.</p></li>
    </ol>
    <p class="suave">Los pacientes te escriben y te pagan a ti, sin comisión. Tú respondes por tu servicio y por tu habilitación en telemedicina.</p>`;
}

/** Todas las páginas: el tablero en «» y un perfil por profesional, cada uno con su dirección. */
export function paginas(html, profesionales, { contacto = "", plan = "" } = {}) {
  const numero = movil(contacto) ?? CONTACTO, precio = PRECIO.test(monto(plan)) ? monto(plan) : TOKEN, usadas = new Set(["fotos", "fuentes", "publicar"]);
  const lista = profesionales.map((p) => {
    const base = direccion(p.nombre);
    let ruta = base;
    for (let n = 2; usadas.has(ruta); n++) ruta = `${base}-${n}`;
    usadas.add(ruta);
    return { ...p, ruta };
  });
  const armar = (partes) => {
    return html.replace(/\{\{(\w+)\}\}/g, (_, x) => partes[x]);
  };
  const tablero = lista.length
    ? `${lista.length > 1 ? buscador(lista) : ""}<ul class="anuncios" aria-label="Profesionales">
      ${lista.map(anuncio).join("\n      ")}
    </ul>
    <p class="aviso" id="nada" role="status" hidden>Nadie coincide con tu búsqueda. Prueba con otra profesión o quita «Disponibles ahora».</p>`
    : `<div class="aviso"><h2>Todavía no se pueden pedir consultas</h2><p class="suave">Estamos preparando el directorio. Pronto verás aquí a los profesionales y sus horarios.</p></div>`;
  const r = {
    "": armar({
      RUTA: "",
      TITULO: "Consulta de salud por videollamada",
      DESCRIPCION: "Elige un profesional de la salud y pide tu consulta por videollamada. No es para urgencias; en Colombia, llama al 123.",
      CUERPO: `<div class="lema"><h1>Consulta de salud por videollamada</h1><p>${lista.length ? "Toca un profesional para ver sus horas y pedir tu cita." : "Muy pronto."}</p></div>\n    ${tablero}`,
    }),
  };
  r.publicar = armar({ RUTA: "publicar/", TITULO: "Anúnciate como profesional de la salud", DESCRIPCION: "Con la compra de historiasclinicas.net publicas tu anuncio de consultas por videollamada.", CUERPO: publicar(numero, precio) });
  for (const p of lista) r[p.ruta] = armar({ RUTA: `${p.ruta}/`, TITULO: `${e(p.nombre)}, ${e(p.profesion)}: consulta por videollamada`, DESCRIPCION: `Pide una consulta por videollamada con ${e(p.nombre)}, ${e(p.profesion)}.`, CUERPO: perfil(p) });
  return r;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const salida = process.argv[2] ?? "_pagina", v = process.env, contacto = v.TELEMEDICINA_CONTACTO ?? "", plan = v.TELEMEDICINA_PLAN ?? "";
  const { profesionales, avisos } = leerProfesionales(v.TELEMEDICINA_PROFESIONALES ?? "");
  if (contacto.trim() && !movil(contacto)) avisos.push("TELEMEDICINA_CONTACTO no sirve: usa 57 y diez dígitos.");
  if (plan.trim() && !PRECIO.test(monto(plan))) avisos.push("TELEMEDICINA_PLAN no sirve: usa solo números.");
  cpSync(SITIO, salida, { recursive: true });
  rmSync(`${salida}/fotos/LEEME.txt`, { force: true });
  for (const [ruta, html] of Object.entries(paginas(readFileSync(`${SITIO}/index.html`, "utf8"), profesionales, { contacto, plan }))) {
    mkdirSync(`${salida}/${ruta}`, { recursive: true });
    writeFileSync(`${salida}/${ruta}/index.html`, html);
  }
  console.log(profesionales.length ? `Directorio abierto. Profesionales: ${profesionales.length}.` : "Directorio sin profesionales: no se pueden pedir consultas.");
  for (const a of avisos) console.log(`::warning::Lista de profesionales: ${a}`);
}
