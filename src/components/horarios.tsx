"use client";
import { useMemo, useState } from "react";
const f = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("es-CO", { timeZone: "America/Bogota", ...o });
const sem = f({ weekday: "short" }), num = f({ day: "numeric" }), mes = f({ month: "short" }), hora = f({ hour: "numeric", minute: "2-digit", hour12: true }), largo = f({ weekday: "long", day: "numeric", month: "long" });

/** Días y horas libres. Envía `inicio` en UTC; siempre muestra la hora de Colombia. */
export function Horarios({ libres, error }: { libres: string[]; error?: string }) {
  const dias = useMemo(() => { const m = new Map<string, string[]>(); for (const h of libres) { const d = largo.format(new Date(h)); m.set(d, [...(m.get(d) ?? []), h]); } return [...m]; }, [libres]);
  const [d, setD] = useState(dias[0]?.[0]);
  if (!dias.length) return <p className="alerta">No hay horarios libres por ahora.</p>;
  const horas = dias.find(([x]) => x === d)?.[1] ?? dias[0][1];
  return (<fieldset aria-describedby="zona"><legend>Elige el horario</legend>
    <p id="zona" className="suave">Hora de Colombia.</p>
    <div className="dias" role="group" aria-label="Día">{dias.map(([x, hs]) => { const q = new Date(hs[0]); return <button type="button" key={x} aria-pressed={x === d} aria-label={x} onClick={() => setD(x)}>{sem.format(q)}<b>{num.format(q)}</b>{mes.format(q)}</button>; })}</div>
    <div className="horas" role="radiogroup" aria-label="Hora" key={d}>{horas.map((h) => <label key={h}><input type="radio" name="inicio" value={h} required />{hora.format(new Date(h))}</label>)}</div>
    {error && <p role="alert" className="alerta mal" style={{ marginTop: 12 }}>{error}</p>}
  </fieldset>);
}
