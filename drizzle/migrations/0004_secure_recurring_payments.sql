ALTER TABLE public.pagamentos
  ADD COLUMN IF NOT EXISTS mp_preapproval_id text,
  ADD COLUMN IF NOT EXISTS next_payment_date timestamptz,
  ADD COLUMN IF NOT EXISTS pix_expires_at timestamptz;

CREATE UNIQUE INDEX IF NOT EXISTS pagamentos_mp_preapproval_id_idx
  ON public.pagamentos (mp_preapproval_id)
  WHERE mp_preapproval_id IS NOT NULL;

REVOKE EXECUTE ON FUNCTION public.fulfil_pagamento(uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.refund_pagamento(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fulfil_pagamento(uuid, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.refund_pagamento(uuid, text) TO service_role;

CREATE OR REPLACE FUNCTION public.sync_preapproval(
  _id uuid,
  _preapproval_id text,
  _status text,
  _next_payment_date timestamptz
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
DECLARE
  o public.pagamentos%ROWTYPE;
BEGIN
  IF _status NOT IN ('pending', 'authorized', 'paused', 'cancelled') THEN
    RAISE EXCEPTION 'STATUS_ASSINATURA_INVALIDO';
  END IF;

  UPDATE public.pagamentos
  SET
    status = CASE WHEN _status = 'authorized' THEN 'paid' ELSE _status END,
    mp_preapproval_id = _preapproval_id,
    next_payment_date = _next_payment_date,
    paid_at = CASE WHEN _status = 'authorized' THEN COALESCE(paid_at, now()) ELSE paid_at END
  WHERE id = _id
    AND produto = 'pro'
    AND metodo = 'cartao'
    AND (mp_preapproval_id IS NULL OR mp_preapproval_id = _preapproval_id)
  RETURNING * INTO o;

  IF NOT FOUND THEN RETURN false; END IF;

  IF _status = 'authorized' THEN
    UPDATE public.profiles
    SET
      plan_type = 'pro',
      pro_until = GREATEST(
        COALESCE(pro_until, now()),
        COALESCE(_next_payment_date, now() + interval '1 month')
      )
    WHERE id = o.user_id;
  END IF;

  RETURN true;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.sync_preapproval(uuid, text, text, timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.sync_preapproval(uuid, text, text, timestamptz) TO service_role;