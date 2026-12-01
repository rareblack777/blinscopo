ALTER TABLE public.profiles
  ADD COLUMN plan_type text NOT NULL DEFAULT 'free',
  ADD COLUMN contracts_generated_count integer NOT NULL DEFAULT 0,
  ADD COLUMN avulso_credits integer NOT NULL DEFAULT 0,
  ADD COLUMN contracts_period_start date NOT NULL DEFAULT (date_trunc('month', now()))::date;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_plan_type_chk CHECK (plan_type IN ('free','avulso','pro'));

CREATE OR REPLACE FUNCTION public.protect_profile_plan()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF current_user IN ('authenticated','anon') THEN
    NEW.plan_type := OLD.plan_type;
    NEW.contracts_generated_count := OLD.contracts_generated_count;
    NEW.avulso_credits := OLD.avulso_credits;
    NEW.contracts_period_start := OLD.contracts_period_start;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER protect_profile_plan BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.protect_profile_plan();

CREATE OR REPLACE FUNCTION public.protect_profile_plan_insert()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF current_user IN ('authenticated','anon') THEN
    NEW.plan_type := 'free'; NEW.contracts_generated_count := 0; NEW.avulso_credits := 0;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER protect_profile_plan_insert BEFORE INSERT ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.protect_profile_plan_insert();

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
  IF p.plan_type = 'pro' THEN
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
REVOKE EXECUTE ON FUNCTION public.consume_contract_quota() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER consume_contract_quota BEFORE INSERT ON public.contratos
  FOR EACH ROW EXECUTE FUNCTION public.consume_contract_quota();