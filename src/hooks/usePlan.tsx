import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import type { PlanInfo } from '@/lib/plan';

export function usePlan() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['plan', user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select('plan_type, contracts_generated_count, avulso_credits, contracts_period_start, pro_until')
        .eq('id', user!.id)
        .maybeSingle();
      if (error) throw error;
      return data as PlanInfo | null;
    },
    refetchOnWindowFocus: true,
  });
}
