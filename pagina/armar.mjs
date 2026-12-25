// Arma el directorio con la lista de profesionales. Sin ninguno válido, no se vende nada.
// Uso: TELEMEDICINA_PROFESIONALES="…" node pagina/armar.mjs [carpeta de salida]
import { cpSync, existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const SITIO = fileURLToPath(new URL("./sitio", import.meta.url));
const e = (x) => String(x).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const pesos = (x) => `$${x.replace(/\B(?=(\d{3})+$)/g, ".")} COP`;
const movil = (x) => { const n = x.replace(/[\s+-]/g, ""); return /^57\d{10}$/.test(n) ? n : null; };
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
    const [nombre, profesion, registro, numero = "", precio = "", ...extra] = linea.split("|").map((x) => x.trim()), whatsapp = movil(numero);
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
    profesionales.push(p);
  });
  return { profesionales, avisos };
}

function tarjeta(p) {
  const mensaje = encodeURIComponent(`Hola, quiero pedir una consulta por videollamada con ${p.nombre}. Prefiero este día y hora: `);
  const letras = p.nombre.split(/\s+/).filter((x) => !/\.$/.test(x)).slice(0, 2).map((x) => [...x][0].toUpperCase()).join("");
  return `<article class="persona" data-numero="${p.whatsapp}" data-nombre="${e(p.nombre)}" data-profesion="${e(p.profesion)}" data-duracion="${p.duracion}"${p.horario ? ` data-horario="${JSON.stringify(p.horario)}"` : ""}>
        <div class="datos">${p.foto ? `<img class="foto" src="fotos/${p.foto}" width="104" height="104" alt="">` : `<span class="foto" aria-hidden="true">${e(letras)}</span>`}<div><h2>${e(p.nombre)}</h2><p>${e(p.profesion)}</p><p class="suave">Registro ${e(p.registro)}</p></div>${p.sobre ? `<p class="sobre">${e(p.sobre)}</p>` : ""}
          <dl class="hechos"><div><dt>Videollamada</dt><dd>${pesos(p.precio)}</dd></div>${p.horario ? `<div><dt>Duración</dt><dd>${p.duracion} minutos</dd></div>` : ""}</dl></div>
        <div class="citas"><a class="boton" href="https://wa.me/${p.whatsapp}?text=${mensaje}" target="_blank" rel="noopener noreferrer"><span class="punto"></span><b>Pedir cita por WhatsApp</b></a><p class="cuando">Pregúntale qué horarios tiene.</p></div>
      </article>`;
}

function buscador(lista) {
  const profesiones = [...new Set(lista.map((p) => p.profesion))].sort((a, b) => a.localeCompare(b, "es"));
  return `<div class="buscar" role="search" hidden><input type="search" aria-label="Buscar por nombre o profesión" placeholder="Nombre o profesión"><select aria-label="Profesión"><option value="">Todas las profesiones</option>${profesiones.map((x) => `<option>${e(x)}</option>`).join("")}</select><label><input type="checkbox"> Disponibles ahora</label></div>`;
}

export function pagina(html, lista, { contacto = "", plan = "" } = {}) {
  const numero = movil(contacto);
  const cuerpo = lista.length
    ? `${lista.length > 1 ? buscador(lista) : ""}${lista.map(tarjeta).join("\n      ")}
      <p class="aviso" id="nada" role="status" hidden>Nadie coincide con tu búsqueda. Prueba con otra profesión o quita «Disponibles ahora».</p>
      <p class="pie">Los profesionales pagan por aparecer aquí. No es una recomendación. Horas de Colombia, sujetas a confirmación.</p>`
    : `<div class="aviso"><h2>Todavía no se pueden pedir consultas</h2><p class="suave">Estamos preparando el directorio. Pronto verás aquí a los profesionales y sus horarios.</p></div>`;
  const partes = {
    LISTA: cuerpo,
    PLAN: PRECIO.test(plan.trim()) ? ` Cuesta ${pesos(plan.trim())} al mes.` : "",
    CONTACTO: numero ? `https://wa.me/${numero}?text=${encodeURIComponent("Hola, soy profesional de la salud y quiero publicar mi perfil en historiasclinicas.net.")}` : "https://academia.historiasclinicas.net/contacto",
  };
  return html.replace(/\{\{(\w+)\}\}/g, (_, x) => partes[x]);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const salida = process.argv[2] ?? "_pagina", v = process.env, contacto = v.TELEMEDICINA_CONTACTO ?? "", plan = v.TELEMEDICINA_PLAN ?? "";
  const { profesionales, avisos } = leerProfesionales(v.TELEMEDICINA_PROFESIONALES ?? "");
  if (contacto.trim() && !movil(contacto)) avisos.push("TELEMEDICINA_CONTACTO no sirve: usa 57 y diez dígitos.");
  if (plan.trim() && !PRECIO.test(plan.trim())) avisos.push("TELEMEDICINA_PLAN no sirve: usa solo números.");
  cpSync(SITIO, salida, { recursive: true });
  rmSync(`${salida}/fotos/LEEME.txt`, { force: true });
  writeFileSync(`${salida}/index.html`, pagina(readFileSync(`${SITIO}/index.html`, "utf8"), profesionales, { contacto, plan }));
  console.log(profesionales.length ? `Directorio abierto. Profesionales: ${profesionales.length}.` : "Directorio sin profesionales: no se pueden pedir consultas.");
  for (const a of avisos) console.log(`::warning::Lista de profesionales: ${a}`);
}
