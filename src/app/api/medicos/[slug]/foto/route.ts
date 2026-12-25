import { medicoActivo } from "@/lib/agenda";
import { leerArchivo, respuestaArchivo } from "@/lib/archivos";
export async function GET(_: Request, { params }: { params: Promise<{ slug: string }> }) {
  const m = await medicoActivo((await params).slug);
  const a = m?.fotoArchivoId ? await leerArchivo(m.fotoArchivoId) : null;
  return a?.clase === "foto" ? respuestaArchivo(a, "foto", true) : new Response(null, { status: 404 });
}
