"use client";
import { useActionState, useEffect, useRef, useState, type InputHTMLAttributes } from "react";
import { Horarios } from "@/components/horarios";
import { TIPOS } from "./tipos";
import { crearReserva, type EstadoReserva } from "./acciones";

function menorDeEdad(n: string) { if (!/^\d{4}-/.test(n)) return null; const h = new Date().toLocaleDateString("en-CA", { timeZone: "America/Bogota" }); const a = Number(h.slice(0, 4)) - Number(n.slice(0, 4)) - (h.slice(5) < n.slice(5) ? 1 : 0); return a >= 0 && a < 18 ? a : null; }

export function FormularioReserva({ libres, consentimiento, control }: { libres: string[]; consentimiento: { version: string; texto: string; textoDatos: string; borrador: boolean }; control?: { citaId: string; nombre: string; menor: number | null } }) {
  const [e, enviar, enviando] = useActionState<EstadoReserva, FormData>(crearReserva, {});
  const [nac, setNac] = useState(""), form = useRef<HTMLFormElement>(null);
  const edad = control ? control.menor : menorDeEdad(nac), menor = edad !== null;
  useEffect(() => { if (e.errores || e.general) form.current?.querySelector<HTMLElement>("[role=alert], [aria-invalid=true]")?.scrollIntoView({ block: "center" }); }, [e]);
  const err = (k: string) => e.errores?.[k];
  const texto = (k: string, rotulo: string, p: InputHTMLAttributes<HTMLInputElement> = {}) => (<div className="campo"><label htmlFor={k}>{rotulo}</label><input id={k} name={k} required aria-invalid={!!err(k)} aria-describedby={err(k) ? `${k}-e` : undefined} {...p} />{err(k) && <p className="mal" id={`${k}-e`}>{err(k)}</p>}</div>);
  const tipo = (k: string) => (<div className="campo"><label htmlFor={k}>Tipo de documento</label><select id={k} name={k} defaultValue="CC">{TIPOS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>{err(k) && <p className="mal">{err(k)}</p>}</div>);
  const marca = (k: string, t: string) => (<label className="marcar"><input type="checkbox" name={k} value="si" required aria-invalid={!!err(k)} /><span>{t}{err(k) && <span className="mal">{err(k)}</span>}</span></label>);
  return (<form ref={form} className="pila" style={{ gap: 32 }} onSubmit={(ev) => { ev.preventDefault(); const f = new FormData(ev.currentTarget); void import("react").then(({ startTransition }) => startTransition(() => enviar(f))); }}>
    {e.general && <p role="alert" className="alerta mal">{e.general}</p>}
    <Horarios libres={libres} error={err("inicio")} />
    {control ? <><input type="hidden" name="control" value={control.citaId} /><p>Control para <strong>{control.nombre}</strong>.</p></> :
    <fieldset><legend>¿Quién va a consultar?</legend><div className="rejilla">
      {texto("nombres", "Nombres", { autoComplete: "given-name", maxLength: 80 })}{texto("apellidos", "Apellidos", { autoComplete: "family-name", maxLength: 80 })}
      {tipo("tipoDocumento")}{texto("documento", "Número de documento", { autoComplete: "off", maxLength: 20 })}
      {texto("nacimiento", "Fecha de nacimiento", { type: "date", onChange: (x) => setNac(x.target.value) })}
      {texto("celular", "Celular", { type: "tel", autoComplete: "tel", maxLength: 20 })}{texto("correo", "Correo", { type: "email", autoComplete: "email", maxLength: 160 })}
    </div></fieldset>}
    {menor && <fieldset><legend>Quién autoriza</legend><p className="suave">El paciente es menor de edad. Debe acompañarlo su madre, padre o tutor durante la consulta.</p><div className="rejilla">
      {texto("repNombre", "Nombre completo del representante", { maxLength: 120 })}
      <div className="campo"><label htmlFor="repParentesco">Relación con el menor</label><select id="repParentesco" name="repParentesco">{["Madre", "Padre", "Tutor legal"].map((x) => <option key={x}>{x}</option>)}</select></div>
      {tipo("repTipoDocumento")}{texto("repDocumento", "Documento del representante", { maxLength: 20 })}</div>
      <div className="campo" style={{ marginTop: 16 }}><label htmlFor="asentimiento">¿El menor está de acuerdo?</label><select id="asentimiento" name="asentimiento" defaultValue="" required aria-invalid={!!err("asentimiento")}><option value="" disabled>Elige una opción</option><option value="si">Sí, se lo expliqué y está de acuerdo</option>{edad! < 7 && <option value="no_comprende">Por su edad, todavía no puede entenderlo</option>}</select>{err("asentimiento") && <p className="mal">{err("asentimiento")}</p>}</div>
    </fieldset>}
    <div className="campo"><label htmlFor="motivo">Motivo de la consulta</label><textarea id="motivo" name="motivo" required minLength={5} maxLength={500} aria-invalid={!!err("motivo")} />{err("motivo") && <p className="mal">{err("motivo")}</p>}<p className="chico">En pocas palabras. Solo lo ve el médico.</p></div>
    <fieldset><legend>Consentimiento</legend>
      {consentimiento.borrador && <p className="alerta aviso">Este texto es un borrador en revisión.</p>}
      <input type="hidden" name="versionConsentimiento" value={consentimiento.version} />
      <div className="texto-legal" tabIndex={0} role="region" aria-label="Consentimiento informado">{consentimiento.texto}</div>
      {marca("consentimiento", menor ? "Leí el consentimiento informado y lo acepto como representante del menor." : "Leí el consentimiento informado y lo acepto.")}
      <div className="texto-legal" tabIndex={0} role="region" aria-label="Autorización de datos personales" style={{ marginTop: 12 }}>{consentimiento.textoDatos}</div>
      {marca("autorizaDatos", "Autorizo el tratamiento de los datos personales y de salud.")}
      {marca("noUrgencia", "Entiendo que no es para urgencias. Ante una emergencia llamaré al 123.")}
    </fieldset>
    <div><button className="boton" disabled={enviando || !libres.length}>{enviando ? "Reservando…" : "Reservar"}</button></div>
  </form>);
}
