-- La doble reserva se impide aquí, no solo en el código: dos citas activas del mismo médico no pueden cruzarse.
CREATE EXTENSION IF NOT EXISTS btree_gist;
--> statement-breakpoint
ALTER TABLE "cita" ADD CONSTRAINT "cita_sin_choque" EXCLUDE USING gist (
  "medico_id" WITH =,
  tstzrange("inicio", "ocupado_hasta", '[)') WITH &&
) WHERE ("estado" IN ('pendiente_pago', 'confirmada', 'en_curso', 'cerrada'));
--> statement-breakpoint
CREATE FUNCTION auditoria_inmutable() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'La auditoría no se edita ni se borra'; END $$;
--> statement-breakpoint
CREATE TRIGGER auditoria_inmutable BEFORE UPDATE OR DELETE ON "auditoria" FOR EACH ROW EXECUTE FUNCTION auditoria_inmutable();
