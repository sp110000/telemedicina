import Link from "next/link";
import { horariosLibres, medicoActivo } from "@/lib/agenda";
import { atencionReal } from "@/lib/config";
import { faltaParaAtencionReal } from "@/lib/ajustes";
import { fechaHora, pesos } from "@/lib/fechas";
import { Urgencias } from "@/components/comunes";

export default async function Inicio() {
  const m = await medicoActivo();
  const abierta = !!m && m.precioCop != null && (!atencionReal() || !(await faltaParaAtencionReal(m)).length);
  const [proximo] = abierta ? await horariosLibres(m) : [];
  return (<div className="ancho">
    <section className="portada">
      <div>
        <h1>Consulta con un médico desde donde estés</h1>
        <p className="entrada">Por videollamada, en el navegador del celular o del computador. Sin instalar nada y sin crear una contraseña.</p>
        <div className="fila">{proximo ? <Link className="boton" href="/reservar">Reservar una consulta</Link> : <p className="alerta">Por ahora no hay horarios disponibles.</p>}<Link className="boton claro" href="/acceder">Ya tengo una cita</Link></div>
        {proximo && <p className="suave" style={{ marginTop: 12 }}>Próximo horario libre: {fechaHora(proximo)}</p>}
      </div>
      {m && <aside className="perfil" aria-label="El médico">
        {m.fotoArchivoId && <img src={`/api/medicos/${m.slug}/foto`} alt={`Foto de ${m.nombre}`} />}
        <h2>{m.nombre}</h2>{m.titulo && <p>{m.titulo}</p>}{m.biografia && <p style={{ whiteSpace: "pre-wrap" }}>{m.biografia}</p>}
        <dl className="datos">
          {m.registro && <><dt>Registro</dt><dd>{m.registro}</dd></>}{m.idiomas && <><dt>Idiomas</dt><dd>{m.idiomas}</dd></>}
          <dt>Duración</dt><dd>{m.duracionMin} minutos</dd>{m.precioCop != null && <><dt>Precio</dt><dd>{pesos(m.precioCop)}</dd></>}
        </dl>
      </aside>}
    </section>
    <section className="seccion"><h2>Cómo funciona</h2><ol className="pasos">
      <li><h3>Reserva</h3><p>Elige un horario y cuenta el motivo.</p></li><li><h3>Paga</h3><p>Transfiere y sube el comprobante. Te avisamos al confirmar.</p></li>
      <li><h3>Conéctate</h3><p>Prueba tu cámara y espera a que el médico te admita.</p></li><li><h3>Recibe tus documentos</h3><p>Descárgalos en PDF y reserva un control si lo necesitas.</p></li>
    </ol></section>
    <section className="seccion"><Urgencias /></section>
  </div>);
}
