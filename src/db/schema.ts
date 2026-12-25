import { sql } from "drizzle-orm";
import { pgTable, text, timestamp, boolean, integer, bigint, uniqueIndex, jsonb, index, date, primaryKey, check } from "drizzle-orm/pg-core";

// Fechas en UTC (timestamptz); se muestran en America/Bogota. Dinero en pesos enteros.
// Las columnas «…Cif» van cifradas con AES-256-GCM (src/lib/cifrado.ts).
const cuando = (n: string) => timestamp(n, { withTimezone: true });

// --- Tablas de Better Auth (nombres exigidos por la biblioteca) ---
export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  role: text("role").notNull().default(""), // «medico», «admin» o «medico,admin». Los pacientes no son usuarios: ver `paciente`.
  twoFactorEnabled: boolean("two_factor_enabled").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const session = pgTable("session", {
  id: text("id").primaryKey(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  token: text("token").notNull().unique(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const account = pgTable("account", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
  refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
  scope: text("scope"),
  password: text("password"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const twoFactor = pgTable("two_factor", {
  id: text("id").primaryKey(),
  secret: text("secret").notNull(),
  backupCodes: text("backup_codes").notNull(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  verified: boolean("verified").default(true),
  failedVerificationCount: integer("failed_verification_count").notNull().default(0),
  lockedUntil: timestamp("locked_until", { withTimezone: true }),
});

export const rateLimit = pgTable("rate_limit", {
  id: text("id").primaryKey(),
  key: text("key").notNull().unique(),
  count: integer("count").notNull(),
  lastRequest: bigint("last_request", { mode: "number" }).notNull(),
});

// --- Personal ---
export const medico = pgTable("medico", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().unique().references(() => user.id),
  slug: text("slug").notNull().unique(),
  nombre: text("nombre").notNull(),
  titulo: text("titulo").notNull().default(""),
  registro: text("registro").notNull().default(""),
  biografia: text("biografia").notNull().default(""),
  idiomas: text("idiomas").notNull().default(""),
  fotoArchivoId: text("foto_archivo_id"),
  precioCop: integer("precio_cop"),
  precioControlCop: integer("precio_control_cop"),
  duracionMin: integer("duracion_min").notNull().default(30),
  entreCitasMin: integer("entre_citas_min").notNull().default(10),
  maximoDiario: integer("maximo_diario").notNull().default(8),
  anticipacionHoras: integer("anticipacion_horas").notNull().default(12),
  ventanaDias: integer("ventana_dias").notNull().default(30),
  activo: boolean("activo").notNull().default(true),
}, (t) => [check("medico_numeros", sql`${t.duracionMin} between 10 and 180 and ${t.entreCitasMin} between 0 and 120 and ${t.maximoDiario} between 1 and 60 and coalesce(${t.precioCop}, 0) >= 0 and coalesce(${t.precioControlCop}, 0) >= 0`)]);

/** Franjas de atención por día. Un descanso es el espacio entre dos franjas. */
export const horario = pgTable("horario", {
  id: text("id").primaryKey(),
  medicoId: text("medico_id").notNull().references(() => medico.id, { onDelete: "cascade" }),
  dia: integer("dia").notNull(), // 0 domingo … 6 sábado
  desdeMin: integer("desde_min").notNull(), // minutos desde medianoche en Bogotá
  hastaMin: integer("hasta_min").notNull(),
}, (t) => [index("horario_medico_idx").on(t.medicoId), check("horario_valido", sql`${t.dia} between 0 and 6 and ${t.desdeMin} >= 0 and ${t.hastaMin} <= 1440 and ${t.desdeMin} < ${t.hastaMin}`)]);

/** Vacaciones y ausencias. */
export const bloqueo = pgTable("bloqueo", {
  id: text("id").primaryKey(),
  medicoId: text("medico_id").notNull().references(() => medico.id, { onDelete: "cascade" }),
  desde: cuando("desde").notNull(),
  hasta: cuando("hasta").notNull(),
  motivo: text("motivo").notNull().default(""),
}, (t) => [check("bloqueo_valido", sql`${t.desde} < ${t.hasta}`)]);

// --- Pacientes ---
/** La identidad es documento + correo: usar el documento de otra persona con otro correo nunca abre su ficha. */
export const paciente = pgTable("paciente", {
  id: text("id").primaryKey(),
  correo: text("correo").notNull(),
  documentoHash: text("documento_hash").notNull(),
  tipoDocumento: text("tipo_documento").notNull(),
  documentoCif: text("documento_cif").notNull(),
  nombres: text("nombres").notNull(),
  apellidos: text("apellidos").notNull(),
  nacimiento: date("nacimiento", { mode: "string" }).notNull(),
  celularCif: text("celular_cif").notNull(),
  creadoEn: cuando("creado_en").notNull().defaultNow(),
}, (t) => [uniqueIndex("paciente_identidad_idx").on(t.documentoHash, t.correo)]);

export const enlaceAcceso = pgTable("enlace_acceso", {
  tokenHash: text("token_hash").primaryKey(),
  pacienteId: text("paciente_id").notNull().references(() => paciente.id, { onDelete: "cascade" }),
  venceEn: cuando("vence_en").notNull(),
  usadoEn: cuando("usado_en"),
});

export const sesionPaciente = pgTable("sesion_paciente", {
  tokenHash: text("token_hash").primaryKey(),
  pacienteId: text("paciente_id").notNull().references(() => paciente.id, { onDelete: "cascade" }),
  /** Si está, la sesión salió de reservar (el correo no está probado) y solo ve esa cita y sus controles. */
  soloCitaId: text("solo_cita_id"),
  venceEn: cuando("vence_en").notNull(),
});

// --- Citas ---
export const cita = pgTable("cita", {
  id: text("id").primaryKey(),
  medicoId: text("medico_id").notNull().references(() => medico.id),
  pacienteId: text("paciente_id").notNull().references(() => paciente.id),
  /** pendiente_pago · confirmada · en_curso · cerrada · vencida · cancelada · no_asistio */
  estado: text("estado").notNull(),
  inicio: cuando("inicio").notNull(),
  fin: cuando("fin").notNull(),
  /** fin + tiempo entre citas. La restricción de exclusión cita_sin_choque usa [inicio, ocupadoHasta). */
  ocupadoHasta: cuando("ocupado_hasta").notNull(),
  motivoCif: text("motivo_cif").notNull(),
  citaOrigenId: text("cita_origen_id"), // control de esta consulta
  representante: jsonb("representante").$type<{ nombre: string; tipoDocumento: string; documentoCif: string; parentesco: string } | null>(),
  // Comprobaciones antes de entrar
  ubicacionCif: text("ubicacion_cif"),
  emergenciaCif: text("emergencia_cif"),
  ingresoEn: cuando("ingreso_en"),
  admitidoEn: cuando("admitido_en"),
  identidadVerificadaEn: cuando("identidad_verificada_en"),
  cerradaEn: cuando("cerrada_en"),
  notasCif: text("notas_cif"),
  reprogramaciones: integer("reprogramaciones").notNull().default(0),
  creadoEn: cuando("creado_en").notNull().defaultNow(),
}, (t) => [
  index("cita_medico_idx").on(t.medicoId, t.inicio), index("cita_paciente_idx").on(t.pacienteId),
  check("cita_rango", sql`${t.inicio} < ${t.fin} and ${t.fin} <= ${t.ocupadoHasta}`),
  check("cita_estado", sql`${t.estado} in ('pendiente_pago','confirmada','en_curso','cerrada','vencida','cancelada','no_asistio')`),
]);

// --- Pagos ---
export const pago = pgTable("pago", {
  id: text("id").primaryKey(),
  citaId: text("cita_id").notNull().unique().references(() => cita.id),
  /** pendiente · en_revision · aprobado · rechazado · vencido · devuelto */
  estado: text("estado").notNull(),
  metodo: text("metodo").notNull().default("transferencia"), // transferencia | wompi | sin_cobro
  referencia: text("referencia").notNull().unique(),
  montoCop: integer("monto_cop").notNull(),
  comprobanteArchivoId: text("comprobante_archivo_id"),
  /** El pago llegó cuando el horario ya no estaba: hay que devolverlo. */
  porDevolver: boolean("por_devolver").notNull().default(false),
  nota: text("nota").notNull().default(""), // la ve el paciente
  venceEn: cuando("vence_en").notNull(),
  actualizadoEn: cuando("actualizado_en").notNull().defaultNow(),
}, (t) => [check("pago_estado", sql`${t.estado} in ('pendiente','en_revision','aprobado','rechazado','vencido','devuelto')`), check("pago_monto", sql`${t.montoCop} >= 0`)]);

/** Avisos de la pasarela: la huella única los hace idempotentes. */
export const eventoPasarela = pgTable("evento_pasarela", {
  huella: text("huella").primaryKey(), // transacción:estado
  referencia: text("referencia").notNull(),
  montoCentavos: bigint("monto_centavos", { mode: "number" }).notNull(),
  moneda: text("moneda").notNull(),
  resultado: text("resultado").notNull(),
  creadoEn: cuando("creado_en").notNull().defaultNow(),
});

// --- Consentimiento ---
export const consentimientoVersion = pgTable("consentimiento_version", {
  version: text("version").primaryKey(),
  texto: text("texto").notNull(),
  /** Autorización de datos personales: se acepta aparte del consentimiento (Res. 1644 de 2026, art. 7). */
  textoDatos: text("texto_datos").notNull(),
  borrador: boolean("borrador").notNull().default(true),
  vigente: boolean("vigente").notNull().default(false),
  creadoEn: cuando("creado_en").notNull().defaultNow(),
}, (t) => [uniqueIndex("consentimiento_vigente_idx").on(t.vigente).where(sql`${t.vigente}`)]);

export const consentimiento = pgTable("consentimiento", {
  citaId: text("cita_id").primaryKey().references(() => cita.id),
  version: text("version").notNull(),
  /** Copia exacta de lo aceptado: no cambia aunque se edite la versión. */
  texto: text("texto").notNull(),
  textoDatos: text("texto_datos").notNull(),
  huella: text("huella").notNull(), // sha256 de los dos textos
  aceptadoPor: text("aceptado_por").notNull(), // paciente | representante
  asentimiento: text("asentimiento").notNull().default("no_aplica"), // si | no_comprende | no_aplica (adulto)
  aceptadoEn: cuando("aceptado_en").notNull().defaultNow(),
  revocadoEn: cuando("revocado_en"),
});

// --- Archivos y documentos (el contenido va cifrado en disco) ---
export const archivo = pgTable("archivo", {
  id: text("id").primaryKey(),
  clase: text("clase").notNull(), // comprobante | documento | foto
  tipo: text("tipo").notNull(),
  bytes: integer("bytes").notNull(),
  sha256: text("sha256").notNull(),
  creadoEn: cuando("creado_en").notNull().defaultNow(),
});

export const documento = pgTable("documento", {
  id: text("id").primaryKey(),
  citaId: text("cita_id").notNull().references(() => cita.id),
  archivoId: text("archivo_id").notNull().unique().references(() => archivo.id),
  tituloCif: text("titulo_cif").notNull(),
  entregadoEn: cuando("entregado_en").notNull().defaultNow(),
});

// --- Transversales ---
/** Quién hizo, vio o descargó qué. Sin datos clínicos. Un disparador impide editarla o borrarla. */
export const auditoria = pgTable("auditoria", {
  id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
  actorTipo: text("actor_tipo").notNull(), // paciente | medico | admin | sistema | pasarela
  actorId: text("actor_id"),
  accion: text("accion").notNull(),
  entidad: text("entidad").notNull(),
  entidadId: text("entidad_id"),
  detalle: jsonb("detalle"),
  creadoEn: cuando("creado_en").notNull().defaultNow(),
}, (t) => [index("auditoria_entidad_idx").on(t.entidad, t.entidadId)]);

export const ajuste = pgTable("ajuste", { clave: text("clave").primaryKey(), valor: text("valor").notNull() });

export const limite = pgTable("limite", {
  clave: text("clave").notNull(),
  ventana: cuando("ventana").notNull(),
  cuenta: integer("cuenta").notNull(),
}, (t) => [primaryKey({ columns: [t.clave, t.ventana] })]);
