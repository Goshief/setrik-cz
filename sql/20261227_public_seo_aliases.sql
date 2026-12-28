CREATE TABLE IF NOT EXISTS public.public_seo_aliases (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 target_kind text NOT NULL CHECK(target_kind IN ('family','product')),
 target_slug text NOT NULL CHECK(target_slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND length(target_slug)<=250),
 alias text NOT NULL CHECK(length(btrim(alias)) BETWEEN 2 AND 120 AND alias !~ '[[:cntrl:]<>]'),
 alias_key text GENERATED ALWAYS AS (regexp_replace(translate(lower(btrim(alias)),'áčďéěíňóřšťúůýž','acdeeinorstuuyz'),'[^a-z0-9]+','','g')) STORED,
 created_by uuid NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
 CHECK(length(alias_key)>=2), UNIQUE(target_kind,target_slug,alias_key)
);
ALTER TABLE public.public_seo_aliases ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.public_seo_aliases FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.public_seo_aliases TO service_role;
CREATE TABLE IF NOT EXISTS public.public_seo_alias_history (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), alias_id uuid NOT NULL,
 target_kind text NOT NULL, target_slug text NOT NULL,
 operation text NOT NULL CHECK(operation IN ('INSERT','UPDATE','DELETE')),
 old_value jsonb, new_value jsonb, changed_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS public_seo_alias_history_target_idx ON public.public_seo_alias_history(target_kind,target_slug,changed_at DESC);
ALTER TABLE public.public_seo_alias_history ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.public_seo_alias_history FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT ON public.public_seo_alias_history TO service_role;
CREATE OR REPLACE FUNCTION public.record_public_seo_alias_history() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
BEGIN
 IF TG_OP='DELETE' THEN
  INSERT INTO public.public_seo_alias_history(alias_id,target_kind,target_slug,operation,old_value) VALUES(OLD.id,OLD.target_kind,OLD.target_slug,TG_OP,to_jsonb(OLD));
  RETURN OLD;
 ELSIF TG_OP='UPDATE' THEN
  IF NEW IS NOT DISTINCT FROM OLD THEN RETURN NEW; END IF;
  INSERT INTO public.public_seo_alias_history(alias_id,target_kind,target_slug,operation,old_value,new_value) VALUES(NEW.id,NEW.target_kind,NEW.target_slug,TG_OP,to_jsonb(OLD),to_jsonb(NEW));
 ELSE
  INSERT INTO public.public_seo_alias_history(alias_id,target_kind,target_slug,operation,new_value) VALUES(NEW.id,NEW.target_kind,NEW.target_slug,TG_OP,to_jsonb(NEW));
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.record_public_seo_alias_history() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.record_public_seo_alias_history() TO service_role;
DROP TRIGGER IF EXISTS public_seo_alias_audit ON public.public_seo_aliases;
CREATE TRIGGER public_seo_alias_audit AFTER INSERT OR UPDATE OR DELETE ON public.public_seo_aliases FOR EACH ROW EXECUTE FUNCTION public.record_public_seo_alias_history();
