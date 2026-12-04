ALTER TABLE public.pagamentos DROP CONSTRAINT pagamentos_status_check;

ALTER TABLE public.pagamentos ADD CONSTRAINT pagamentos_status_check
  CHECK (status IN ('pending', 'paid', 'refunded', 'cancelled', 'paused', 'failed', 'rejected'));