// Agenda de cada profesional a partir de su horario. Sin red, sin datos guardados: todo pasa en el navegador.
// Colombia no cambia de hora: siempre UTC-5.
const MIN = 60_000, DIA = 1440, ADELANTO = 60, DIAS = 14;
const SEMANA = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

export const enColombia = (ms) => { const d = new Date(ms - 300 * MIN); return { dia: d.getUTCDay(), min: d.getUTCHours() * 60 + d.getUTCMinutes() }; };
export const hora = (m) => `${Math.floor(m / 60) % 12 || 12}:${String(m % 60).padStart(2, "0")} ${m < 720 ? "a." : "p."} m.`;

/** `horario`: siete listas de tramos [desde, hasta] en minutos, empezando por el domingo. */
export const atiende = (horario, ms) => { const { dia, min } = enColombia(ms); return horario[dia].some(([a, b]) => min >= a && min < b); };

/** Próximos días con las horas que todavía se pueden pedir, con al menos una hora de adelanto. */
export function proximos(horario, duracion, ms) {
  const { min } = enColombia(ms);
  return Array.from({ length: DIAS }, (_, i) => {
    const d = new Date(ms - 300 * MIN + i * DIA * MIN), horas = [];
    for (const [a, b] of horario[d.getUTCDay()]) for (let m = a; m + duracion <= b; m += duracion) if (i || m >= min + ADELANTO) horas.push(m);
    return { nombre: i === 0 ? "hoy" : i === 1 ? "mañana" : SEMANA[d.getUTCDay()], fecha: `${d.getUTCDate()} ${MESES[d.getUTCMonth()]}`, horas };
  });
}

/** Las cuatro horas que se ven sin desplegar: si atiende de madrugada, primero las de la mañana. */
export const primeras = (d) => { const claras = d.nombre === "hoy" ? d.horas : d.horas.filter((m) => m >= 420); return (claras.length ? claras : d.horas).slice(0, 4); };

const enlace = (numero, texto) => `https://wa.me/${numero}?text=${encodeURIComponent(texto)}`;
const nodo = (tipo, texto, clase) => { const n = document.createElement(tipo); if (texto) n.textContent = texto; if (clase) n.className = clase; return n; };

/** Verde o rojo, y siempre con palabras. Quien no publica su horario no lleva ninguno. */
function marcar(tarjeta, ahora) {
  tarjeta.classList.toggle("ahora", ahora);
  tarjeta.classList.toggle("cerrado", !ahora);
  tarjeta.querySelector(".estado span:last-child").textContent = ahora ? "Disponible ahora" : "No disponible";
}

function encender(tarjeta) {
  const { numero, nombre } = tarjeta.dataset, horario = JSON.parse(tarjeta.dataset.horario), duracion = +tarjeta.dataset.duracion;
  const citas = tarjeta.querySelector(".citas"), boton = citas.querySelector(".boton"), texto = boton.querySelector("b"), pie = citas.querySelector(".cuando");
  const normal = { href: boton.href, texto: texto.textContent };
  const agenda = nodo("div", "", "agenda"), antes = nodo("button", "‹"), dias = nodo("div", "", "dias"), luego = nodo("button", "›"), mas = nodo("button", "", "mas");
  antes.type = luego.type = mas.type = "button";
  antes.setAttribute("aria-label", "Días anteriores"); luego.setAttribute("aria-label", "Días siguientes");
  agenda.append(antes, dias, luego); citas.append(agenda, mas);
  // Empieza en el primer día con horas: un «hoy» vacío no ayuda a nadie
  const inicio = Math.max(0, proximos(horario, duracion, Date.now()).findIndex((d) => d.horas.length));
  let desde = inicio, todo = false, firma = "";
  const pintar = () => {
    const ms = Date.now(), lista = proximos(horario, duracion, ms), ahora = atiende(horario, ms), primero = lista.find((d) => d.horas.length);
    const nueva = JSON.stringify([ahora, desde, todo, lista]);
    if (nueva === firma) return;
    firma = nueva;
    marcar(tarjeta, ahora);
    texto.textContent = ahora ? "Disponible ahora" : normal.texto;
    boton.href = ahora ? enlace(numero, `Hola, vi en historiasclinicas.net que ${nombre} está en su horario de atención. ¿Me puede atender ahora por videollamada?`) : normal.href;
    pie.textContent = ahora ? "Está en su horario. Escríbele y te confirma si puede atenderte ya." : primero ? `Atiende ${primero.nombre === "hoy" || primero.nombre === "mañana" ? primero.nombre : `el ${primero.nombre} ${primero.fecha}`} desde las ${hora(primero.horas[0])}, hora de Colombia` : "Pregúntale su próximo horario.";
    const vista = lista.slice(desde, desde + 3), alto = Math.max(1, ...vista.map((d) => d.horas.length)), filas = todo ? alto : Math.min(4, alto), visibles = (d) => (todo ? d.horas : primeras(d));
    dias.replaceChildren(...vista.map((d) => {
      const c = nodo("div", "", "dia"), h = nodo("h2", d.nombre[0].toUpperCase() + d.nombre.slice(1));
      h.append(nodo("span", d.fecha)); c.append(h);
      const horas = visibles(d);
      for (let i = 0; i < filas; i++) {
        if (horas[i] === undefined) { const v = nodo("i", "–"); v.setAttribute("aria-hidden", "true"); c.append(v); continue; }
        const a = nodo("a", hora(horas[i]).replace("a. m.", "am").replace("p. m.", "pm"));
        a.href = enlace(numero, `Hola, quiero pedir una consulta por videollamada con ${nombre} ${d.nombre === "hoy" || d.nombre === "mañana" ? d.nombre : `el ${d.nombre}`} ${d.fecha} a las ${hora(horas[i])}, hora de Colombia. ¿Está disponible?`);
        a.target = "_blank"; a.rel = "noopener noreferrer"; a.setAttribute("aria-label", `${a.textContent}, ${d.nombre} ${d.fecha}: pedir cita con ${nombre}`);
        c.append(a);
      }
      return c;
    }));
    antes.disabled = desde === 0; luego.disabled = desde + 3 >= DIAS;
    mas.hidden = alto <= 4; mas.textContent = todo ? "Ver menos horas" : "Ver más horas"; mas.setAttribute("aria-expanded", todo);
  };
  antes.onclick = () => { desde = Math.max(0, desde - 3); pintar(); };
  luego.onclick = () => { desde += 3; pintar(); };
  mas.onclick = () => { todo = !todo; pintar(); };
  pintar();
  return pintar;
}

function filtrar(tarjetas) {
  const caja = document.querySelector(".buscar"), nada = document.querySelector("#nada");
  if (!caja) return () => {};
  const [palabra, profesion, ya] = caja.querySelectorAll("input[type=search], select, input[type=checkbox]");
  const llano = (x) => x.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const aplicar = () => {
    let hay = 0;
    for (const t of tarjetas) {
      t.hidden = !(llano(t.textContent).includes(llano(palabra.value.trim())) && (!profesion.value || t.dataset.profesion === profesion.value) && (!ya.checked || t.classList.contains("ahora")));
      hay += !t.hidden;
    }
    nada.hidden = hay > 0;
  };
  caja.hidden = false;
  caja.addEventListener("input", aplicar);
  return aplicar;
}

if (typeof document !== "undefined") {
  const tarjetas = [...document.querySelectorAll(".anuncio")], aplicar = filtrar(tarjetas);
  const agendas = [...document.querySelectorAll(".persona[data-horario]")].map(encender);
  for (const t of tarjetas) if (t.dataset.horario) {
    const horario = JSON.parse(t.dataset.horario);
    agendas.push(() => marcar(t, atiende(horario, Date.now())));
  }
  const refrescar = () => { agendas.forEach((f) => f()); aplicar(); };
  refrescar();
  setInterval(refrescar, 20_000);
  document.addEventListener("visibilitychange", () => document.hidden || refrescar());
}
