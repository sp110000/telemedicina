CREATE TABLE "account" (
	"id" text PRIMARY KEY NOT NULL,
	"account_id" text NOT NULL,
	"provider_id" text NOT NULL,
	"user_id" text NOT NULL,
	"access_token" text,
	"refresh_token" text,
	"id_token" text,
	"access_token_expires_at" timestamp with time zone,
	"refresh_token_expires_at" timestamp with time zone,
	"scope" text,
	"password" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ajuste" (
	"clave" text PRIMARY KEY NOT NULL,
	"valor" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "archivo" (
	"id" text PRIMARY KEY NOT NULL,
	"clase" text NOT NULL,
	"tipo" text NOT NULL,
	"bytes" integer NOT NULL,
	"sha256" text NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "auditoria" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "auditoria_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"actor_tipo" text NOT NULL,
	"actor_id" text,
	"accion" text NOT NULL,
	"entidad" text NOT NULL,
	"entidad_id" text,
	"detalle" jsonb,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "bloqueo" (
	"id" text PRIMARY KEY NOT NULL,
	"medico_id" text NOT NULL,
	"desde" timestamp with time zone NOT NULL,
	"hasta" timestamp with time zone NOT NULL,
	"motivo" text DEFAULT '' NOT NULL,
	CONSTRAINT "bloqueo_valido" CHECK ("bloqueo"."desde" < "bloqueo"."hasta")
);
--> statement-breakpoint
CREATE TABLE "cita" (
	"id" text PRIMARY KEY NOT NULL,
	"medico_id" text NOT NULL,
	"paciente_id" text NOT NULL,
	"estado" text NOT NULL,
	"inicio" timestamp with time zone NOT NULL,
	"fin" timestamp with time zone NOT NULL,
	"ocupado_hasta" timestamp with time zone NOT NULL,
	"motivo_cif" text NOT NULL,
	"cita_origen_id" text,
	"representante" jsonb,
	"ubicacion_cif" text,
	"emergencia_cif" text,
	"ingreso_en" timestamp with time zone,
	"admitido_en" timestamp with time zone,
	"identidad_verificada_en" timestamp with time zone,
	"cerrada_en" timestamp with time zone,
	"notas_cif" text,
	"reprogramaciones" integer DEFAULT 0 NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "cita_rango" CHECK ("cita"."inicio" < "cita"."fin" and "cita"."fin" <= "cita"."ocupado_hasta"),
	CONSTRAINT "cita_estado" CHECK ("cita"."estado" in ('pendiente_pago','confirmada','en_curso','cerrada','vencida','cancelada','no_asistio'))
);
--> statement-breakpoint
CREATE TABLE "consentimiento" (
	"cita_id" text PRIMARY KEY NOT NULL,
	"version" text NOT NULL,
	"texto" text NOT NULL,
	"texto_datos" text NOT NULL,
	"huella" text NOT NULL,
	"aceptado_por" text NOT NULL,
	"asentimiento" text DEFAULT 'no_aplica' NOT NULL,
	"aceptado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"revocado_en" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "consentimiento_version" (
	"version" text PRIMARY KEY NOT NULL,
	"texto" text NOT NULL,
	"texto_datos" text NOT NULL,
	"borrador" boolean DEFAULT true NOT NULL,
	"vigente" boolean DEFAULT false NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "documento" (
	"id" text PRIMARY KEY NOT NULL,
	"cita_id" text NOT NULL,
	"archivo_id" text NOT NULL,
	"titulo_cif" text NOT NULL,
	"entregado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "documento_archivo_id_unique" UNIQUE("archivo_id")
);
--> statement-breakpoint
CREATE TABLE "enlace_acceso" (
	"token_hash" text PRIMARY KEY NOT NULL,
	"paciente_id" text NOT NULL,
	"vence_en" timestamp with time zone NOT NULL,
	"usado_en" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "evento_pasarela" (
	"huella" text PRIMARY KEY NOT NULL,
	"referencia" text NOT NULL,
	"monto_centavos" bigint NOT NULL,
	"moneda" text NOT NULL,
	"resultado" text NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "horario" (
	"id" text PRIMARY KEY NOT NULL,
	"medico_id" text NOT NULL,
	"dia" integer NOT NULL,
	"desde_min" integer NOT NULL,
	"hasta_min" integer NOT NULL,
	CONSTRAINT "horario_valido" CHECK ("horario"."dia" between 0 and 6 and "horario"."desde_min" >= 0 and "horario"."hasta_min" <= 1440 and "horario"."desde_min" < "horario"."hasta_min")
);
--> statement-breakpoint
CREATE TABLE "limite" (
	"clave" text NOT NULL,
	"ventana" timestamp with time zone NOT NULL,
	"cuenta" integer NOT NULL,
	CONSTRAINT "limite_clave_ventana_pk" PRIMARY KEY("clave","ventana")
);
--> statement-breakpoint
CREATE TABLE "medico" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"slug" text NOT NULL,
	"nombre" text NOT NULL,
	"titulo" text DEFAULT '' NOT NULL,
	"registro" text DEFAULT '' NOT NULL,
	"biografia" text DEFAULT '' NOT NULL,
	"idiomas" text DEFAULT '' NOT NULL,
	"foto_archivo_id" text,
	"precio_cop" integer,
	"precio_control_cop" integer,
	"duracion_min" integer DEFAULT 30 NOT NULL,
	"entre_citas_min" integer DEFAULT 10 NOT NULL,
	"maximo_diario" integer DEFAULT 8 NOT NULL,
	"anticipacion_horas" integer DEFAULT 12 NOT NULL,
	"ventana_dias" integer DEFAULT 30 NOT NULL,
	"activo" boolean DEFAULT true NOT NULL,
	CONSTRAINT "medico_user_id_unique" UNIQUE("user_id"),
	CONSTRAINT "medico_slug_unique" UNIQUE("slug"),
	CONSTRAINT "medico_numeros" CHECK ("medico"."duracion_min" between 10 and 180 and "medico"."entre_citas_min" between 0 and 120 and "medico"."maximo_diario" between 1 and 60 and coalesce("medico"."precio_cop", 0) >= 0 and coalesce("medico"."precio_control_cop", 0) >= 0)
);
--> statement-breakpoint
CREATE TABLE "paciente" (
	"id" text PRIMARY KEY NOT NULL,
	"correo" text NOT NULL,
	"documento_hash" text NOT NULL,
	"tipo_documento" text NOT NULL,
	"documento_cif" text NOT NULL,
	"nombres" text NOT NULL,
	"apellidos" text NOT NULL,
	"nacimiento" date NOT NULL,
	"celular_cif" text NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "pago" (
	"id" text PRIMARY KEY NOT NULL,
	"cita_id" text NOT NULL,
	"estado" text NOT NULL,
	"metodo" text DEFAULT 'transferencia' NOT NULL,
	"referencia" text NOT NULL,
	"monto_cop" integer NOT NULL,
	"comprobante_archivo_id" text,
	"por_devolver" boolean DEFAULT false NOT NULL,
	"nota" text DEFAULT '' NOT NULL,
	"vence_en" timestamp with time zone NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "pago_cita_id_unique" UNIQUE("cita_id"),
	CONSTRAINT "pago_referencia_unique" UNIQUE("referencia"),
	CONSTRAINT "pago_estado" CHECK ("pago"."estado" in ('pendiente','en_revision','aprobado','rechazado','vencido','devuelto')),
	CONSTRAINT "pago_monto" CHECK ("pago"."monto_cop" >= 0)
);
--> statement-breakpoint
CREATE TABLE "rate_limit" (
	"id" text PRIMARY KEY NOT NULL,
	"key" text NOT NULL,
	"count" integer NOT NULL,
	"last_request" bigint NOT NULL,
	CONSTRAINT "rate_limit_key_unique" UNIQUE("key")
);
--> statement-breakpoint
CREATE TABLE "sesion_paciente" (
	"token_hash" text PRIMARY KEY NOT NULL,
	"paciente_id" text NOT NULL,
	"solo_cita_id" text,
	"vence_en" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "session" (
	"id" text PRIMARY KEY NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"token" text NOT NULL,
	"ip_address" text,
	"user_agent" text,
	"user_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "session_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "two_factor" (
	"id" text PRIMARY KEY NOT NULL,
	"secret" text NOT NULL,
	"backup_codes" text NOT NULL,
	"user_id" text NOT NULL,
	"verified" boolean DEFAULT true,
	"failed_verification_count" integer DEFAULT 0 NOT NULL,
	"locked_until" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "user" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"email_verified" boolean DEFAULT false NOT NULL,
	"image" text,
	"role" text DEFAULT '' NOT NULL,
	"two_factor_enabled" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "user_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "verification" (
	"id" text PRIMARY KEY NOT NULL,
	"identifier" text NOT NULL,
	"value" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "account" ADD CONSTRAINT "account_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bloqueo" ADD CONSTRAINT "bloqueo_medico_id_medico_id_fk" FOREIGN KEY ("medico_id") REFERENCES "public"."medico"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cita" ADD CONSTRAINT "cita_medico_id_medico_id_fk" FOREIGN KEY ("medico_id") REFERENCES "public"."medico"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cita" ADD CONSTRAINT "cita_paciente_id_paciente_id_fk" FOREIGN KEY ("paciente_id") REFERENCES "public"."paciente"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "consentimiento" ADD CONSTRAINT "consentimiento_cita_id_cita_id_fk" FOREIGN KEY ("cita_id") REFERENCES "public"."cita"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "documento" ADD CONSTRAINT "documento_cita_id_cita_id_fk" FOREIGN KEY ("cita_id") REFERENCES "public"."cita"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "documento" ADD CONSTRAINT "documento_archivo_id_archivo_id_fk" FOREIGN KEY ("archivo_id") REFERENCES "public"."archivo"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "enlace_acceso" ADD CONSTRAINT "enlace_acceso_paciente_id_paciente_id_fk" FOREIGN KEY ("paciente_id") REFERENCES "public"."paciente"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "horario" ADD CONSTRAINT "horario_medico_id_medico_id_fk" FOREIGN KEY ("medico_id") REFERENCES "public"."medico"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "medico" ADD CONSTRAINT "medico_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pago" ADD CONSTRAINT "pago_cita_id_cita_id_fk" FOREIGN KEY ("cita_id") REFERENCES "public"."cita"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sesion_paciente" ADD CONSTRAINT "sesion_paciente_paciente_id_paciente_id_fk" FOREIGN KEY ("paciente_id") REFERENCES "public"."paciente"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session" ADD CONSTRAINT "session_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "two_factor" ADD CONSTRAINT "two_factor_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "auditoria_entidad_idx" ON "auditoria" USING btree ("entidad","entidad_id");--> statement-breakpoint
CREATE INDEX "cita_medico_idx" ON "cita" USING btree ("medico_id","inicio");--> statement-breakpoint
CREATE INDEX "cita_paciente_idx" ON "cita" USING btree ("paciente_id");--> statement-breakpoint
CREATE UNIQUE INDEX "consentimiento_vigente_idx" ON "consentimiento_version" USING btree ("vigente") WHERE "consentimiento_version"."vigente";--> statement-breakpoint
CREATE INDEX "horario_medico_idx" ON "horario" USING btree ("medico_id");--> statement-breakpoint
CREATE UNIQUE INDEX "paciente_identidad_idx" ON "paciente" USING btree ("documento_hash","correo");