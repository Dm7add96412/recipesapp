CREATE EXTENSION IF NOT EXISTS pg_trgm;--> statement-breakpoint
CREATE EXTENSION IF NOT EXISTS unaccent;--> statement-breakpoint
CREATE OR REPLACE FUNCTION f_unaccent(text) RETURNS text
  LANGUAGE sql IMMUTABLE PARALLEL SAFE STRICT
  AS $$ SELECT public.unaccent('public.unaccent'::regdictionary, $1) $$;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS foods_name_fi_trgm ON foods USING gin (f_unaccent(lower(coalesce(name_fi, ''))) gin_trgm_ops);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS foods_name_en_trgm ON foods USING gin (f_unaccent(lower(coalesce(name_en, ''))) gin_trgm_ops);
