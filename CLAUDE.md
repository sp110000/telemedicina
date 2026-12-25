# CLAUDE.md: telemedicina

Plataforma de videoconsulta: Next.js 15, TypeScript, PostgreSQL 17, Drizzle, Better Auth y WebRTC nativo. Autohospedada con Docker Compose: aplicación, base, coturn y Caddy.

## Reglas
- Código, textos, commits y documentos en español. COP en enteros. Fechas en UTC, mostradas en America/Bogota.
- El repositorio es público: ningún secreto, dato personal ni de pacientes. Pruebas con datos ficticios.
- `ATENCION_REAL` solo lo enciende el médico. Nunca lo cambies ni lo pongas en `true` por defecto.
- No se graba. No guardes ni registres audio, video ni chat. Nada sensible en URL, correos ni registros.
- Sin CDN, rastreadores ni servicios de video de terceros. Dependencias con licencia apta para uso comercial.
- No digas «cifrado de extremo a extremo» ni «cumple la norma».
- Sin dependencia de código ni de base con `academia` o `historiasclinicas_net`.
- No quites ni debilites pruebas.

## Comandos
- `./demo.sh` levanta todo. Desarrollo: `npm run dev` (necesita `.env.local`; ver docs/INSTALACION.md).
- `npm run typecheck` · `npm run lint` · `npm test` (crea la base `telemedicina_pruebas`) · `npm run build`
- `npm run test:e2e` contra :3000 ya levantado con `npm start`, `WOMPI_ACTIVO=1`, `CORREO_BUZON_LOCAL=1` y coturn en el contenedor `tm-turn` (ver `ci.yml`). **Cancela las citas de esa base.**
- `npm run db:generar` tras cambiar `src/db/schema.ts`. No edites una migración publicada.

## Dónde está cada cosa
- `servidor.ts`: Next + WebSocket `/ws` en un proceso, y la limpieza de cada minuto. `src/lib/entorno.ts` va de primero.
- `src/lib/sala.ts`: salas en memoria (globalThis) y credenciales TURN. `acceso-sala.ts`: quién entra.
- `src/components/llamada.ts`: WebRTC. Solo el médico ofrece. `sala.tsx`: la interfaz.
- `src/lib/pagos.ts`: `cambiarPago` es el único que cambia el estado de un pago.
- `src/lib/sesion-paciente.ts`: usa `suyas(s)` en TODA consulta del paciente. `sesion.ts`: `exigirMedico` y `exigirAdmin` en cada página y acción.
- `src/lib/cifrado.ts`: columnas `…Cif` y archivos; el contexto ata cada dato a su fila.
- La restricción `cita_sin_choque` y la auditoría inmutable están en `drizzle/0001_reglas.sql`.
- Pendientes y pruebas manuales: `docs/ESTADO.md`. Actualízalo al cerrar cada paso.
