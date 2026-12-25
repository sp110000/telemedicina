// Arma la página: en preparación o, si hay profesionales válidos, abierta a pedir citas.
// Uso: TELEMEDICINA_PROFESIONALES="…" node pagina/armar.mjs [carpeta de salida]
import { cpSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const SITIO = fileURLToPath(new URL("./sitio", import.meta.url));
const e = (x) => x.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** «Nombre | Profesión | Registro | WhatsApp | Precio», una por línea. `errores`: números de línea, sin su contenido. */
export function leerProfesionales(lista) {
  const profesionales = [], errores = [];
  lista.split(/\r?\n/).forEach((linea, i) => {
    if (!linea.trim()) return;
    const [nombre, profesion, registro, numero = "", precio = "", ...sobra] = linea.split("|").map((x) => x.trim());
    const whatsapp = numero.replace(/[\s+-]/g, "");
    if (!nombre || !profesion || !registro || sobra.length || !/^57\d{10}$/.test(whatsapp) || !/^[1-9]\d{0,8}$/.test(precio)) return errores.push(i + 1);
    profesionales.push({ nombre, profesion, registro, whatsapp, precio });
  });
  return { profesionales, errores };
}

function fila(p) {
  const pesos = p.precio.replace(/\B(?=(\d{3})+$)/g, ".");
  const mensaje = encodeURIComponent(`Hola, quiero pedir una consulta de telemedicina con ${p.nombre}. Prefiero este día y hora: `);
  return `<li><div><h2>${e(p.nombre)}</h2><p class="suave">${e(p.profesion)}. Registro ${e(p.registro)}</p></div><p class="precio">$${pesos} COP</p><a class="pedir" href="https://wa.me/${p.whatsapp}?text=${mensaje}" target="_blank" rel="noopener noreferrer" aria-label="Pedir cita por WhatsApp con ${e(p.nombre)}">Pedir cita por WhatsApp</a></li>`;
}

export function pagina(html, profesionales) {
  const preparacion = /<!--preparacion-->(.*?)<!--\/preparacion-->/gs, abierta = /<!--abierta (.*?) \/abierta-->/gs;
  if (!profesionales.length) return html.replace(preparacion, (_, x) => x).replace(abierta, "");
  return html
    .replace(preparacion, "")
    .replace(abierta, (_, x) => x)
    .replaceAll("historiasclinicas.net, en preparación:", "historiasclinicas.net:")
    .replaceAll("Servicio en preparación: consulta", "Consulta")
    .replaceAll("onsulta con un médico", "onsulta con un profesional de la salud")
    .replace("{{PROFESIONALES}}", () => profesionales.map(fila).join("\n"));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const salida = process.argv[2] ?? "_pagina";
  const { profesionales, errores } = leerProfesionales(process.env.TELEMEDICINA_PROFESIONALES ?? "");
  cpSync(SITIO, salida, { recursive: true });
  writeFileSync(`${salida}/index.html`, pagina(readFileSync(`${SITIO}/index.html`, "utf8"), profesionales));
  console.log(profesionales.length ? `Página abierta. Profesionales: ${profesionales.length}.` : "Página en preparación.");
  for (const n of errores) console.log(`::warning::TELEMEDICINA_PROFESIONALES: la línea ${n} no se publicó. Revisa los cinco datos (pagina/README.md).`);
}
