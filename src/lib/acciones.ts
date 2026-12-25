import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";

/** Vuelve a la página con un aviso corto. El texto sale de nuestro código: nunca lleva datos personales. */
export function volver(ruta: string, m: { ok?: string; error?: string }): never {
  revalidatePath(ruta);
  redirect(`${ruta}?${new URLSearchParams(m as Record<string, string>)}`);
}
export const objeto = (f: FormData) => Object.fromEntries([...f].filter(([k]) => !k.startsWith("$ACTION")));
export function leer<T extends z.ZodTypeAny>(e: T, f: FormData, ruta: string): z.infer<T> {
  const r = e.safeParse(objeto(f));
  if (!r.success) volver(ruta, { error: r.error.issues[0].message });
  return r.data;
}
export type Aviso = Promise<{ ok?: string; error?: string }>;
