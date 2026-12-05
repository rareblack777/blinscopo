import { useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Layout } from '@/components/Layout';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { toast } from 'sonner';
import { Ban, CheckCircle2, KeyRound, Search, ShieldAlert, Trash2, Crown } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useIsAdmin } from '@/hooks/useIsAdmin';

interface Conta {
  id: string; email: string | null; created_at: string; last_sign_in_at: string | null;
  suspenso: boolean; admin: boolean; vip_courtesy: boolean; plan_type: string; pro_until: string | null; avulso_credits: number; contratos: number; clientes: number; modulos: number; valor: number;
}
interface Overview {
  metricas: Record<'usuarios' | 'ativos30d' | 'novos30d' | 'suspensos' | 'contratos' | 'clientes' | 'modulos' | 'volume', number>;
  contas: Conta[];
  recentes: { titulo: string; valor_total: number; created_at: string; email: string }[];
}

const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const data = (s: string | null) => (s ? new Date(s).toLocaleDateString('pt-BR') : 'nunca');

async function call(body: Record<string, unknown>) {
  const { data, error } = await supabase.functions.invoke('admin-panel', { body });
  if (data?.error) throw new Error(data.error);
  if (error) {
    const ctx = (error as any).context;
    let msg = 'Erro ao executar ação';
    try { msg = (await ctx.json()).error || msg; } catch { /* ignore */ }
    throw new Error(msg);
  }
  return data;
}

export default function Usuarios() {
  const isAdmin = useIsAdmin();
  const [params, setParams] = useSearchParams();
  const tab = params.get('aba') || 'metricas';
  const q = useQuery<Overview>({ queryKey: ['admin-overview'], queryFn: () => call({ action: 'overview' }), enabled: !!isAdmin });

  if (isAdmin === false) return <Navigate to="/" replace />;

  return (
    <Layout>
      <div className="page-header">
        <h1 className="page-title">Painel de Administração</h1>
        <p className="page-subtitle">Visão geral da plataforma, contas e propriedade do sistema</p>
      </div>
      {isAdmin === null || q.isLoading ? (
        <div className="text-muted-foreground">Carregando...</div>
      ) : q.isError ? (
        <Card className="p-6 text-center space-y-3">
          <p className="text-muted-foreground">Não foi possível carregar o painel.</p>
          <Button variant="outline" onClick={() => q.refetch()}>Tentar de novo</Button>
        </Card>
      ) : (
        <Tabs value={tab} onValueChange={(v) => setParams((p) => { p.set('aba', v); return p; })}>
          <TabsList className="mb-4">
            <TabsTrigger value="metricas">Métricas</TabsTrigger>
            <TabsTrigger value="contas">Contas</TabsTrigger>
            <TabsTrigger value="propriedade">Propriedade</TabsTrigger>
          </TabsList>
          <TabsContent value="metricas"><Metricas d={q.data!} /></TabsContent>
          <TabsContent value="contas"><Contas contas={q.data!.contas} /></TabsContent>
          <TabsContent value="propriedade"><Propriedade contas={q.data!.contas} /></TabsContent>
        </Tabs>
      )}
    </Layout>
  );
}

function Metricas({ d }: { d: Overview }) {
  const m = d.metricas;
  const cards = [
    ['Usuários', m.usuarios], ['Ativos (30 dias)', m.ativos30d], ['Novos (30 dias)', m.novos30d],
    ['Suspensos', m.suspensos], ['Contratos gerados', m.contratos], ['Volume em contratos', brl(m.volume)],
    ['Clientes cadastrados', m.clientes], ['Módulos cadastrados', m.modulos],
  ];
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {cards.map(([l, v]) => (
          <Card key={l as string} className="p-4">
            <div className="text-xs text-muted-foreground">{l}</div>
            <div className="text-2xl font-semibold mt-1">{v}</div>
          </Card>
        ))}
      </div>
      <Card className="p-4">
        <h2 className="font-medium mb-3">Contratos recentes</h2>
        {d.recentes.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhum contrato ainda.</p>
        ) : (
          <div className="divide-y">
            {d.recentes.map((c, i) => (
              <div key={i} className="py-2 flex justify-between text-sm gap-4">
                <div className="min-w-0">
                  <div className="font-medium truncate">{c.titulo}</div>
                  <div className="text-muted-foreground truncate">{c.email} · {data(c.created_at)}</div>
                </div>
                <div className="font-mono whitespace-nowrap">{brl(Number(c.valor_total))}</div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

function Contas({ contas }: { contas: Conta[] }) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [busca, setBusca] = useState('');
  const [confirmar, setConfirmar] = useState<{ conta: Conta; action: 'suspend' | 'reactivate' | 'delete' | 'grant_vip' | 'revoke_vip' } | null>(null);
  const m = useMutation({
    mutationFn: (v: { userId: string; action: string }) => call(v),
    onSuccess: (_d, v) => {
      toast.success(v.action === 'grant_vip' ? 'VIP de cortesia concedido' : v.action === 'revoke_vip' ? 'Cortesia removida; plano pago e créditos preservados' : v.action === 'delete' ? 'Conta excluída' : v.action === 'suspend' ? 'Conta suspensa' : 'Conta reativada');
      qc.invalidateQueries({ queryKey: ['admin-overview'] });
    },
    onError: (e: Error) => toast.error(e.message),
    onSettled: () => setConfirmar(null),
  });
  const lista = contas.filter((c) => (c.email || '').toLowerCase().includes(busca.toLowerCase()));
  const textos = {
    grant_vip: ['Conceder VIP de cortesia?', 'Libera os benefícios Pro sem prazo e sem cobrança. Não concede acesso administrativo nem cancela assinaturas existentes.'],
    revoke_vip: ['Remover VIP de cortesia?', 'Remove somente a cortesia. Períodos pagos, créditos e dados são preservados.'],
    suspend: ['Suspender conta?', 'A pessoa não conseguirá mais entrar no app. Os dados dela ficam guardados e você pode reativar depois.'],
    reactivate: ['Reativar conta?', 'A pessoa volta a conseguir entrar normalmente.'],
    delete: ['Excluir conta definitivamente?', 'Apaga o acesso e todos os clientes, módulos, contratos e dados dessa pessoa. Não dá para desfazer.'],
  };

  return (
    <div className="space-y-3">
      <div className="relative">
        <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <Input className="pl-9" placeholder="Buscar por e-mail" value={busca} onChange={(e) => setBusca(e.target.value)} />
      </div>
      {lista.length === 0 && <Card className="p-6 text-center text-muted-foreground">Nenhuma conta encontrada</Card>}
      {lista.map((c) => {
        const eu = c.id === user?.id;
        return (
          <Card key={c.id} className="p-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="font-medium flex items-center gap-2 flex-wrap">
                  <span className="truncate">{c.email}</span>
                  {eu && <span className="text-xs text-muted-foreground">(você)</span>}
                  {c.admin && <Badge>Dono · VIP isento</Badge>}
                  {!c.admin && <Badge variant="outline">{c.vip_courtesy ? 'VIP de cortesia' : c.plan_type === 'pro' && c.pro_until && new Date(c.pro_until).getTime() > Date.now() ? 'Pro Mensal' : c.avulso_credits > 0 ? 'Avulso' : 'Gratuito'}</Badge>}
                  {c.suspenso ? <Badge variant="destructive">Suspensa</Badge> : <Badge variant="secondary">Ativa</Badge>}
                </div>
                <div className="text-xs text-muted-foreground mt-1">
                  Cadastro {data(c.created_at)} · Último acesso {data(c.last_sign_in_at)} · {c.contratos} contratos ({brl(c.valor)}) · {c.clientes} clientes · {c.modulos} módulos
                </div>
              </div>
              {!eu && (
                <div className="flex flex-wrap gap-1 shrink-0">
                  {!c.admin && <Button variant="outline" size="sm" disabled={m.isPending} onClick={() => setConfirmar({ conta: c, action: c.vip_courtesy ? 'revoke_vip' : 'grant_vip' })}>
                    <Crown className="h-4 w-4 mr-1" />{c.vip_courtesy ? 'Remover VIP' : 'Conceder VIP'}
                  </Button>}
                  {c.suspenso ? (
                    <Button variant="outline" size="sm" onClick={() => setConfirmar({ conta: c, action: 'reactivate' })}>
                      <CheckCircle2 className="h-4 w-4 mr-1" />Reativar
                    </Button>
                  ) : (
                    <Button variant="outline" size="sm" onClick={() => setConfirmar({ conta: c, action: 'suspend' })}>
                      <Ban className="h-4 w-4 mr-1" />Suspender
                    </Button>
                  )}
                  <Button variant="ghost" size="icon" aria-label="Excluir" onClick={() => setConfirmar({ conta: c, action: 'delete' })}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              )}
            </div>
          </Card>
        );
      })}
      <AlertDialog open={!!confirmar} onOpenChange={(o) => !o && setConfirmar(null)}>
        <AlertDialogContent>
          {confirmar && (
            <>
              <AlertDialogHeader>
                <AlertDialogTitle>{textos[confirmar.action][0]}</AlertDialogTitle>
                <AlertDialogDescription>
                  <strong>{confirmar.conta.email}</strong> — {textos[confirmar.action][1]}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                <AlertDialogAction
                  disabled={m.isPending}
                  onClick={(e) => { e.preventDefault(); m.mutate({ userId: confirmar.conta.id, action: confirmar.action }); }}
                >
                  {m.isPending ? 'Aguarde...' : 'Confirmar'}
                </AlertDialogAction>
              </AlertDialogFooter>
            </>
          )}
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function Propriedade({ contas }: { contas: Conta[] }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const candidatos = contas.filter((c) => c.id !== user?.id && !c.suspenso);
  const [alvo, setAlvo] = useState('');
  const [email, setEmail] = useState('');
  const [palavra, setPalavra] = useState('');
  const [senha, setSenha] = useState('');
  const escolhido = candidatos.find((c) => c.id === alvo);
  const pronto = !!escolhido && email.trim().toLowerCase() === (escolhido.email || '').toLowerCase() && palavra === 'TRANSFERIR' && senha.length > 0;

  const m = useMutation({
    mutationFn: () => call({ action: 'transfer', userId: alvo, confirmEmail: email.trim(), confirmText: palavra, password: senha }),
    onSuccess: () => {
      toast.success('Propriedade transferida. Você agora é um usuário comum.');
      qc.invalidateQueries();
      navigate('/', { replace: true });
      window.location.reload();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Card className="p-6 space-y-5 border-destructive/40">
      <div className="flex gap-3">
        <ShieldAlert className="h-6 w-6 text-destructive shrink-0" />
        <div>
          <h2 className="font-semibold">Transferir a propriedade do sistema</h2>
          <p className="text-sm text-muted-foreground mt-1">
            Use somente ao vender o programa. O novo dono passa a ter acesso exclusivo a este painel e
            <strong> você perde o acesso de administrador</strong>. Sua conta e seus dados continuam existindo como usuário comum.
          </p>
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="novo-dono">1. Escolha o novo dono</Label>
        <select id="novo-dono" className="w-full h-10 rounded-md border bg-background px-3 text-sm"
          value={alvo} onChange={(e) => { setAlvo(e.target.value); setEmail(''); }}>
          <option value="">Selecione uma conta...</option>
          {candidatos.map((c) => <option key={c.id} value={c.id}>{c.email}</option>)}
        </select>
        {candidatos.length === 0 && <p className="text-xs text-muted-foreground">O comprador precisa criar uma conta no app primeiro.</p>}
      </div>

      {escolhido && (
        <>
          <div className="space-y-2">
            <Label htmlFor="conf-email">2. Digite o e-mail do novo dono para confirmar</Label>
            <Input id="conf-email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder={escolhido.email || ''} autoComplete="off" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="conf-palavra">3. Digite TRANSFERIR</Label>
            <Input id="conf-palavra" value={palavra} onChange={(e) => setPalavra(e.target.value)} autoComplete="off" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="conf-senha">4. Sua senha atual</Label>
            <Input id="conf-senha" type="password" value={senha} onChange={(e) => setSenha(e.target.value)} autoComplete="current-password" />
          </div>
          <Button variant="destructive" className="w-full" disabled={!pronto || m.isPending} onClick={() => m.mutate()}>
            <KeyRound className="h-4 w-4 mr-2" />
            {m.isPending ? 'Verificando...' : 'Transferir propriedade definitivamente'}
          </Button>
        </>
      )}
    </Card>
  );
}
