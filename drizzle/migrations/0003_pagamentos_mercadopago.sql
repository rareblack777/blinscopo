ALTER TABLE public.profiles ADD COLUMN pro_until timestamptz;

CREATE TABLE public.pagamentos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  produto text NOT NULL CHECK (produto IN ('avulso','pro')),
  metodo text NOT NULL CHECK (metodo IN ('pix','cartao')),
  valor numeric(10,2) NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','paid','refunded','cancelled')),
  mp_payment_id text,
  pix_qr_code text,
  pix_qr_base64 text,
  checkout_url text,
  last_check_at timestamptz,
  paid_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.pagamentos TO authenticated;
GRANT ALL ON public.pagamentos TO service_role;
ALTER TABLE public.pagamentos ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users view own pagamentos" ON public.pagamentos FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.fulfil_pagamento(_id uuid, _mp_id text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE o public.pagamentos%ROWTYPE;
BEGIN
  UPDATE public.pagamentos SET status='paid', mp_payment_id=_mp_id, paid_at=now()
    WHERE id=_id AND status='pending' RETURNING * INTO o;
  IF NOT FOUND THEN RETURN false; END IF;
  IF o.produto='avulso' THEN
    UPDATE public.profiles SET avulso_credits = avulso_credits + 3,
      plan_type = CASE WHEN plan_type='pro' THEN 'pro' ELSE 'avulso' END WHERE id=o.user_id;
  ELSE
    UPDATE public.profiles SET plan_type='pro',
      pro_until = GREATEST(COALESCE(pro_until, now()), now()) + interval '30 days' WHERE id=o.user_id;
  END IF;
  RETURN true;
END $$;

CREATE OR REPLACE FUNCTION public.refund_pagamento(_id uuid, _mp_id text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE o public.pagamentos%ROWTYPE;
BEGIN
  UPDATE public.pagamentos SET status='refunded' WHERE id=_id AND status='paid' AND mp_payment_id=_mp_id RETURNING * INTO o;
  IF NOT FOUND THEN RETURN false; END IF;
  IF o.produto='avulso' THEN
    UPDATE public.profiles SET avulso_credits = GREATEST(avulso_credits - 3, 0) WHERE id=o.user_id;
  ELSE
    UPDATE public.profiles SET pro_until = pro_until - interval '30 days' WHERE id=o.user_id;
  END IF;
  RETURN true;
END $$;
REVOKE EXECUTE ON FUNCTION public.fulfil_pagamento(uuid,text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.refund_pagamento(uuid,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fulfil_pagamento(uuid,text) TO service_role;
GRANT EXECUTE ON FUNCTION public.refund_pagamento(uuid,text) TO service_role;

CREATE OR REPLACE FUNCTION public.consume_contract_quota()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE p public.profiles%ROWTYPE; month_start date := (date_trunc('month', now()))::date;
BEGIN
  SELECT * INTO p FROM public.profiles WHERE id = NEW.user_id FOR UPDATE;
  IF NOT FOUND THEN
    INSERT INTO public.profiles (id) VALUES (NEW.user_id) RETURNING * INTO p;
  END IF;
  IF p.contracts_period_start < month_start THEN
    UPDATE public.profiles SET contracts_generated_count = 0, contracts_period_start = month_start WHERE id = p.id;
    p.contracts_generated_count := 0;
  END IF;
  IF p.plan_type = 'pro' AND (p.pro_until IS NULL OR p.pro_until > now()) THEN
    NULL;
  ELSIF p.avulso_credits > 0 THEN
    UPDATE public.profiles SET avulso_credits = avulso_credits - 1 WHERE id = p.id;
  ELSIF p.contracts_generated_count < 2 THEN
    UPDATE public.profiles SET contracts_generated_count = contracts_generated_count + 1 WHERE id = p.id;
  ELSE
    RAISE EXCEPTION 'LIMITE_PLANO_ATINGIDO';
  END IF;
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.protect_profile_plan()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF current_user IN ('authenticated','anon') THEN
    NEW.plan_type := OLD.plan_type;
    NEW.contracts_generated_count := OLD.contracts_generated_count;
    NEW.avulso_credits := OLD.avulso_credits;
    NEW.contracts_period_start := OLD.contracts_period_start;
    NEW.pro_until := OLD.pro_until;
  END IF;
  RETURN NEW;
END $$;