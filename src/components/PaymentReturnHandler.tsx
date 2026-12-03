import { useEffect } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { UpgradeDialog } from '@/components/UpgradeDialog';

/** Handles both Pix/card returns and subscription approvals without trusting URL status. */
export function PaymentReturnHandler() {
  const [params] = useSearchParams();
  const orderId = params.get('pagamento');
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (orderId && !loading && !user && location.pathname !== '/auth') {
      navigate(`/auth?pagamento=${encodeURIComponent(orderId)}`, { replace: true });
    }
  }, [orderId, loading, user, location.pathname, navigate]);

  if (!orderId || !user || location.pathname === '/auth') return null;

  const close = () => {
    const next = new URLSearchParams(params);
    next.delete('pagamento');
    navigate({ pathname: location.pathname, search: next.toString() }, { replace: true });
  };

  return <UpgradeDialog open onOpenChange={(open) => !open && close()} initialOrderId={orderId} />;
}
