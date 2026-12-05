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
      if (!user) return null;
      const [profile, role, courtesy] = await Promise.all([supabase
        .from('profiles')
        .select('plan_type, contracts_generated_count, avulso_credits, contracts_period_start, pro_until')
        .eq('id', user.id)
        .maybeSingle(),
        supabase.rpc('has_role', { _user_id: user.id, _role: 'admin' }),
        supabase.from('vip_courtesies').select('user_id').eq('user_id', user.id).maybeSingle(),
      ]);
      if (profile.error) throw profile.error;
      if (role.error) throw role.error;
      if (courtesy.error) throw courtesy.error;
      if (!profile.data) return null;
      return { ...profile.data, is_admin: role.data === true, vip_courtesy: !!courtesy.data } as PlanInfo;
    },
    refetchOnWindowFocus: true,
    refetchInterval: 30_000,
  });
}
