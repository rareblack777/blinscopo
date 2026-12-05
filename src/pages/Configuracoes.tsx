import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Layout } from '@/components/Layout';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { Settings, Save, Lock, ImagePlus, UserCheck, Receipt } from 'lucide-react';
import { usePlan } from '@/hooks/usePlan';
import { useAuth } from '@/hooks/useAuth';
import { UpgradeDialog, ProBadge } from '@/components/UpgradeDialog';
import { isPro } from '@/lib/plan';
import type { Tables } from '@/integrations/supabase/types';

interface Configuracao {
  id?: string;
  nome_prestador: string;
  empresa: string;
  cnpj_cpf: string;
  endereco: string;
  telefone: string;
  email: string;
  logo_data_url?: string | null;
}

const statusLabels: Record<string, string> = {
  pending: 'Pendente',
  paid: 'Pago',
  authorized: 'Ativo',
  paused: 'Pausada',
  cancelled: 'Cancelada',
  refunded: 'Estornado',
  failed: 'Não concluído',
  rejected: 'Recusado',
};

export default function Configuracoes() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [upgrade, setUpgrade] = useState<string | null>(null);
  const { user } = useAuth();
  const { data: plan } = usePlan();
  const pro = isPro(plan);
  const [config, setConfig] = useState<Configuracao>({
    nome_prestador: '', empresa: '', cnpj_cpf: '', endereco: '', telefone: '', email: '',
  });

  const { data: pagamentos = [] } = useQuery({
    queryKey: ['pagamentos', user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase.from('pagamentos')
        .select('id, created_at, produto, metodo, valor, status, next_payment_date, mp_preapproval_id')
        .order('created_at', { ascending: false }).limit(30);
      if (error) throw error;
      return data as Array<Pick<Tables<'pagamentos'>, 'id' | 'created_at' | 'produto' | 'metodo' | 'valor' | 'status' | 'next_payment_date' | 'mp_preapproval_id'>>;
    },
  });

  useEffect(() => {
    async function fetchConfig() {
      const { data } = await supabase.from('configuracoes').select('*').maybeSingle();
      if (data) {
        setConfig({
          id: data.id,
          nome_prestador: data.nome_prestador || '',
          empresa: data.empresa || '',
          cnpj_cpf: data.cnpj_cpf || '',
          endereco: data.endereco || '',
          telefone: data.telefone || '',
          email: data.email || '',
          logo_data_url: data.logo_data_url,
        });
      }
      setLoading(false);
    }
    void fetchConfig();
  }, []);

  async function handleSave() {
    if (!config.nome_prestador.trim()) {
      toast.error('O Nome do Prestador é obrigatório para a validade do contrato.');
      return;
    }
    if (!config.cnpj_cpf.trim()) {
      toast.error('O CPF/CNPJ é obrigatório para a validade do contrato.');
      return;
    }

    setSaving(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      toast.error('Usuário não autenticado');
      setSaving(false);
      return;
    }

    const values = {
      nome_prestador: config.nome_prestador || null,
      empresa: config.empresa || null,
      cnpj_cpf: config.cnpj_cpf || null,
      endereco: config.endereco || null,
      telefone: config.telefone || null,
      email: config.email || null,
      ...(pro ? { logo_data_url: config.logo_data_url || null } : {}),
    };
    const { error } = config.id
      ? await supabase.from('configuracoes').update(values).eq('id', config.id)
      : await supabase.from('configuracoes').insert([{ ...values, user_id: user.id }]);

    if (error) toast.error('Erro ao salvar configurações');
    else toast.success('Configurações salvas!');
    setSaving(false);
  }

  if (loading) {
    return <Layout><div className="text-muted-foreground">Carregando...</div></Layout>;
  }

  return (
    <Layout>
      <div className="page-header">
        <h1 className="page-title flex items-center gap-2"><Settings className="h-6 w-6" />Configurações</h1>
        <p className="page-subtitle">Dados do prestador que aparecem nos contratos</p>
      </div>

      <Card className="p-6 max-w-2xl">
        <div className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="nome_prestador">Nome do Prestador <span className="text-destructive">*</span></Label>
              <Input id="nome_prestador" value={config.nome_prestador} onChange={(e) => setConfig({ ...config, nome_prestador: e.target.value })} placeholder="Seu nome completo" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="empresa">Empresa <span className="text-destructive">*</span></Label>
              <Input id="empresa" value={config.empresa} onChange={(e) => setConfig({ ...config, empresa: e.target.value })} placeholder="Nome da empresa" />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="cnpj_cpf">CPF/CNPJ <span className="text-destructive">*</span></Label>
              <Input id="cnpj_cpf" value={config.cnpj_cpf} onChange={(e) => setConfig({ ...config, cnpj_cpf: e.target.value })} placeholder="000.000.000-00" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="telefone">Telefone <span className="text-destructive">*</span></Label>
              <Input id="telefone" value={config.telefone} onChange={(e) => setConfig({ ...config, telefone: e.target.value })} placeholder="(00) 00000-0000" />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="email">Email (opcional)</Label>
            <Input id="email" type="email" value={config.email} onChange={(e) => setConfig({ ...config, email: e.target.value })} placeholder="seu@email.com" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="endereco">Endereço (opcional)</Label>
            <Input id="endereco" value={config.endereco} onChange={(e) => setConfig({ ...config, endereco: e.target.value })} placeholder="Rua, número, cidade - UF" />
          </div>

          {pro && <div className="space-y-3 border-t pt-4">
            <Label htmlFor="logo-upload">Logo da empresa (PNG ou JPG, até 500 KB)</Label>
            <Input id="logo-upload" type="file" accept="image/png,image/jpeg" onChange={(event) => {
              const file = event.target.files?.[0];
              if (!file) return;
              if (!['image/png', 'image/jpeg'].includes(file.type) || file.size > 500_000) { toast.error('Use PNG ou JPG de até 500 KB.'); return; }
              const reader = new FileReader();
              reader.onload = () => { if (typeof reader.result === 'string') setConfig((c) => ({ ...c, logo_data_url: reader.result as string })); };
              reader.readAsDataURL(file);
            }} />
            {config.logo_data_url && <div className="flex items-center gap-3"><img src={config.logo_data_url} alt="Logo da empresa" className="h-16 w-24 object-contain" /><Button variant="ghost" size="sm" onClick={() => setConfig({ ...config, logo_data_url: null })}>Remover logo</Button></div>}
          </div>}

          <div className="grid sm:grid-cols-2 gap-3 pt-2">
            {[
              { icon: ImagePlus, t: 'Logo da empresa', d: 'Sua logo no topo de cada contrato.', reason: 'Com o Plano Pro, sua logo aparece em todos os contratos, passando mais confiança ao cliente.' },
              { icon: UserCheck, t: 'Salvamento automático', d: 'Dados da empresa e clientes recorrentes salvos.', reason: 'Com o Plano Pro, os dados da sua empresa e dos clientes recorrentes ficam salvos e preenchidos sozinhos.' },
            ].map((feature) => (
              <button key={feature.t} type="button" onClick={() => !pro && setUpgrade(feature.reason)} className="text-left border rounded-md p-3 hover:bg-accent/50 transition-colors">
                <div className="flex items-center gap-2 text-sm font-medium">
                  <feature.icon className="h-4 w-4" />{feature.t}
                  {!pro && <><ProBadge /><Lock className="h-3 w-3 ml-auto text-muted-foreground" /></>}
                </div>
                <p className="text-xs text-muted-foreground mt-1">{pro ? 'Disponível no seu plano.' : feature.d}</p>
              </button>
            ))}
          </div>

          <div className="pt-4">
            <Button onClick={handleSave} disabled={saving}>
              <Save className="h-4 w-4 mr-2" />{saving ? 'Salvando...' : 'Salvar Configurações'}
            </Button>
          </div>
        </div>
      </Card>

      <Card className="p-6 max-w-2xl mt-6">
        <div className="flex items-center gap-2 font-medium"><Receipt className="h-5 w-5" />Histórico de pagamentos</div>
        <p className="text-sm text-muted-foreground mt-1">Seus pedidos, valores e situação no Mercado Pago.</p>
        {pagamentos.length === 0 ? (
          <p className="text-sm text-muted-foreground border rounded-md p-4 mt-5">Nenhum pagamento realizado ainda.</p>
        ) : (
          <div className="mt-5 divide-y">
            {pagamentos.map((pagamento) => {
              const assinaturaAtiva = !!pagamento.mp_preapproval_id && pagamento.status === 'paid';
              return (
                <div key={pagamento.id} className="py-4 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center gap-3 sm:justify-between">
                  <div>
                    <div className="text-sm font-medium">{pagamento.produto === 'pro' ? 'Pro Mensal' : 'Passe Avulso'}</div>
                    <div className="text-xs text-muted-foreground mt-1">
                      {new Date(pagamento.created_at).toLocaleDateString('pt-BR')} · {pagamento.metodo === 'pix' ? 'Pix' : 'Cartão'}
                    </div>
                    {assinaturaAtiva && pagamento.next_payment_date && (
                      <div className="text-xs text-muted-foreground mt-1">Próxima cobrança: {new Date(pagamento.next_payment_date).toLocaleDateString('pt-BR')}</div>
                    )}
                  </div>
                  <div className="flex items-center gap-3 sm:text-right">
                    <span className="text-sm font-medium">{Number(pagamento.valor).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</span>
                    <Badge variant={['failed', 'rejected', 'refunded'].includes(pagamento.status) ? 'destructive' : pagamento.status === 'pending' ? 'secondary' : 'outline'}>
                      {assinaturaAtiva ? 'Ativo' : statusLabels[pagamento.status] ?? pagamento.status}
                    </Badge>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      <UpgradeDialog open={!!upgrade} onOpenChange={(value) => !value && setUpgrade(null)} reason={upgrade ?? undefined} />
    </Layout>
  );
}
