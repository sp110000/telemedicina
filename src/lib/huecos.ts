import { deBogota, diaIso, diaSemana, sumarDias } from "./fechas";

export type Rango = { inicio: Date; hasta: Date };
export type ReglasAgenda = { duracionMin: number; entreCitasMin: number; maximoDiario: number; anticipacionHoras: number; ventanaDias: number };

/** Horarios libres. Pura: recibe todo lo que necesita. `ocupados` ya incluye el tiempo entre citas. */
export function huecos(p: { reglas: ReglasAgenda; horario: { dia: number; desdeMin: number; hastaMin: number }[]; bloqueos: Rango[]; ocupados: Rango[]; ahora: Date }): Date[] {
  const { reglas: r } = p;
  const minimo = p.ahora.getTime() + r.anticipacionHoras * 3_600_000;
  const hoy = diaIso(p.ahora);
  const porDia = new Map<string, number>();
  for (const o of p.ocupados) { const d = diaIso(o.inicio); porDia.set(d, (porDia.get(d) ?? 0) + 1); }
  const libres: Date[] = [];
  for (let n = 0; n <= r.ventanaDias; n++) {
    const d = sumarDias(hoy, n);
    if ((porDia.get(d) ?? 0) >= r.maximoDiario) continue;
    const franjas = p.horario.filter((h) => h.dia === diaSemana(d)).sort((a, b) => a.desdeMin - b.desdeMin);
    for (const h of franjas) {
      for (let m = h.desdeMin; m + r.duracionMin <= h.hastaMin; m += r.duracionMin + r.entreCitasMin) {
        const ini = deBogota(d, m), fin = deBogota(d, m + r.duracionMin), hasta = deBogota(d, m + r.duracionMin + r.entreCitasMin);
        if (ini.getTime() < minimo) continue;
        if (p.bloqueos.some((b) => b.inicio < fin && ini < b.hasta)) continue;
        if (p.ocupados.some((o) => o.inicio < hasta && ini < o.hasta)) continue;
        libres.push(ini);
      }
    }
  }
  return libres;
}
