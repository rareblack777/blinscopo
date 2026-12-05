CREATE TABLE public.vip_courtesies (user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE, granted_by uuid NOT NULL, granted_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.vip_courtesies TO authenticated;
GRANT ALL ON public.vip_courtesies TO service_role;
ALTER TABLE public.vip_courtesies ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own courtesy" ON public.vip_courtesies FOR SELECT TO authenticated USING (auth.uid() = user_id);
ALTER TABLE public.contratos ADD COLUMN has_watermark boolean NOT NULL DEFAULT true, ADD COLUMN ai_enabled boolean NOT NULL DEFAULT true;
ALTER TABLE public.configuracoes ADD COLUMN logo_data_url text CHECK (logo_data_url IS NULL OR (length(logo_data_url) < 700000 AND logo_data_url ~ '^data:image/(png|jpeg);base64,'));
ALTER TABLE public.pagamentos ADD COLUMN credits_granted integer NOT NULL DEFAULT 1 CHECK (credits_granted IN (1,3));
UPDATE public.pagamentos SET credits_granted=3 WHERE produto='avulso';
CREATE OR REPLACE FUNCTION public.consume_contract_quota() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO public AS $$
DECLARE p public.profiles%ROWTYPE; month_start date := date_trunc('month', now())::date;
BEGIN
  IF public.has_role(NEW.user_id, 'admin') OR EXISTS (SELECT 1 FROM public.vip_courtesies WHERE user_id=NEW.user_id) THEN
    NEW.has_watermark := false; NEW.ai_enabled := true; RETURN NEW;
  END IF;
  SELECT * INTO p FROM public.profiles WHERE id=NEW.user_id FOR UPDATE;
  IF NOT FOUND THEN INSERT INTO public.profiles(id) VALUES(NEW.user_id) RETURNING * INTO p; END IF;
  IF p.contracts_period_start < month_start THEN
    UPDATE public.profiles SET contracts_generated_count=0, contracts_period_start=month_start WHERE id=p.id;
    p.contracts_generated_count := 0;
  END IF;
  IF p.plan_type='pro' AND p.pro_until > now() THEN
    NEW.has_watermark := false; NEW.ai_enabled := true;
  ELSIF p.avulso_credits > 0 THEN
    UPDATE public.profiles SET avulso_credits=avulso_credits-1 WHERE id=p.id;
    NEW.has_watermark := false; NEW.ai_enabled := true;
  ELSIF p.contracts_generated_count < 3 THEN
    NEW.has_watermark := p.contracts_generated_count >= 1;
    NEW.ai_enabled := p.contracts_generated_count < 1;
    UPDATE public.profiles SET contracts_generated_count=contracts_generated_count+1 WHERE id=p.id;
  ELSE RAISE EXCEPTION 'LIMITE_PLANO_ATINGIDO'; END IF;
  RETURN NEW;
END $$;
CREATE OR REPLACE FUNCTION public.fulfil_pagamento(_id uuid, _mp_id text) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO public AS $$
DECLARE o public.pagamentos%ROWTYPE;
BEGIN
  UPDATE public.pagamentos SET status='paid', mp_payment_id=_mp_id, paid_at=now() WHERE id=_id AND status='pending' RETURNING * INTO o;
  IF NOT FOUND THEN RETURN false; END IF;
  IF o.produto='avulso' THEN
    UPDATE public.profiles SET avulso_credits=avulso_credits+o.credits_granted, plan_type=CASE WHEN plan_type='pro' THEN 'pro' ELSE 'avulso' END WHERE id=o.user_id;
  ELSE UPDATE public.profiles SET plan_type='pro', pro_until=GREATEST(COALESCE(pro_until,now()),now())+interval '30 days' WHERE id=o.user_id; END IF;
  RETURN true;
END $$;
CREATE OR REPLACE FUNCTION public.refund_pagamento(_id uuid, _mp_id text) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO public AS $$
DECLARE o public.pagamentos%ROWTYPE;
BEGIN
  UPDATE public.pagamentos SET status='refunded' WHERE id=_id AND status='paid' AND mp_payment_id=_mp_id RETURNING * INTO o;
  IF NOT FOUND THEN RETURN false; END IF;
  IF o.produto='avulso' THEN UPDATE public.profiles SET avulso_credits=GREATEST(avulso_credits-o.credits_granted,0) WHERE id=o.user_id;
  ELSE UPDATE public.profiles SET pro_until=pro_until-interval '30 days' WHERE id=o.user_id; END IF;
  RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.fulfil_pagamento(uuid,text), public.refund_pagamento(uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.fulfil_pagamento(uuid,text), public.refund_pagamento(uuid,text) TO service_role;