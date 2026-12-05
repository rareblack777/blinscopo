CREATE OR REPLACE FUNCTION public.enforce_contract_tier() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO public AS $$
DECLARE clause text;
BEGIN
  IF TG_OP='UPDATE' THEN NEW.has_watermark := OLD.has_watermark; NEW.ai_enabled := OLD.ai_enabled; END IF;
  IF NOT NEW.ai_enabled THEN
    FOR clause IN SELECT clausula_ia FROM public.modulos_escopo WHERE user_id=NEW.user_id AND clausula_ia IS NOT NULL AND clausula_ia <> '' LOOP
      NEW.texto_contrato := replace(NEW.texto_contrato, clause, '');
    END LOOP;
    SELECT COALESCE(jsonb_agg(item || '{"clausula":null}'::jsonb), '[]'::jsonb) INTO NEW.modulos_json FROM jsonb_array_elements(NEW.modulos_json) AS item;
  END IF;
  IF NEW.has_watermark AND position('Gerado gratuitamente via Blinscopo' IN COALESCE(NEW.texto_contrato,''))=0 THEN NEW.texto_contrato := COALESCE(NEW.texto_contrato,'') || E'\n\nGerado gratuitamente via Blinscopo'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER enforce_contract_tier BEFORE INSERT OR UPDATE ON public.contratos FOR EACH ROW EXECUTE FUNCTION public.enforce_contract_tier();