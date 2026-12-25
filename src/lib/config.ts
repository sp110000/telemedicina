/** Interruptor de atención real: se lee en el servidor en cada petición. Solo «true» exacto lo enciende. */
export const atencionReal = () => process.env.ATENCION_REAL === "true";
export const baseUrl = () => process.env.BETTER_AUTH_URL ?? "http://localhost:3000";
export const segura = () => baseUrl().startsWith("https://");
export const HORAS_PARA_PAGAR = 2;
/** El paciente puede entrar a la sala de espera desde 30 minutos antes y hasta 2 horas después del final. */
export const MIN_ANTES = 30, MIN_DESPUES = 120;
