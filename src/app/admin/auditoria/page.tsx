import { desc } from "drizzle-orm";
import { db, schema } from "@/db";
import { fechaCorta } from "@/lib/fechas";
import { exigirAdmin } from "@/lib/sesion";
export const metadata = { title: "Auditoría" };
export default async function P() {
  await exigirAdmin();
  const fs = await db.query.auditoria.findMany({ orderBy: desc(schema.auditoria.id), limit: 300 });
  return (<div className="ancho"><h1>Auditoría</h1><p className="suave">Últimos 300 movimientos. No se pueden editar ni borrar.</p><div className="tabla" tabIndex={0} role="region" aria-label="Auditoría"><table><thead><tr><th>Fecha</th><th>Quién</th><th>Qué hizo</th><th>Sobre qué</th></tr></thead><tbody>{fs.map((f) => <tr key={f.id}><td>{fechaCorta(f.creadoEn)}</td><td>{f.actorTipo} <span className="suave num">{f.actorId?.slice(0, 8)}</span></td><td>{f.accion}</td><td>{f.entidad} <span className="suave num">{f.entidadId?.slice(0, 8)}</span></td></tr>)}</tbody></table></div></div>);
}
