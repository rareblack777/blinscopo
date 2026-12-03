import { useCallback, useEffect, useRef, useState } from 'react';
import { FunctionsHttpError } from '@supabase/supabase-js';
import { useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  BadgeCheck,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  Loader2,
  MessageCircle,
  QrCode,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

type Produto = 'avulso' | 'pro';
type Metodo = 'pix' | 'cartao';
type Etapa = 'planos' | 'metodo' | 'pix' | 'cartao' | 'sucesso';

type CheckoutOrder = {
  id: string;
  produto: Produto;
  metodo: Metodo;
  status: string;
  created_at: string;
  checkout_url?: string | null;
  pix_qr_code?: string | null;
  pix_qr_base64?: string | null;
  pix_expires_at?: string | null;
  next_payment_date?: string | null;
};

interface Props {
  open: boolean;
  onOpenChange: (value: boolean) => void;
  reason?: string;
  initialOrderId?: string;
}

const SUPPORT_URL = 'https://wa.me/5582999936156?text=Ol%C3%A1%21%20Tenho%20uma%20d%C3%BAvida%20sobre%20os%20planos%20do%20Blinscopo.';

const opcoes: Array<{
  produto: Produto;
  nome: string;
  preco: string;
  sufixo: string;
  cta: string;
  destaque?: boolean;
  nota: string;
  itens: Array<{ texto: string; incluido: boolean }>;
}> = [
  {
    produto: 'avulso',
    nome: 'Passe Avulso',
    preco: 'R$ 14,90',
    sufixo: 'pagamento único',
    cta: 'Quero o Avulso',
    nota: 'Compra pontual, sem mensalidade e sem renovação automática.',
    itens: [
      { texto: '3 contratos sem marca d’água', incluido: true },
      { texto: 'Não salva dados da empresa e clientes', incluido: false },
      { texto: 'Sem logo própria', incluido: false },
    ],
  },
  {
    produto: 'pro',
    nome: 'Pro Mensal',
    preco: 'R$ 39,90',
    sufixo: '/mês',
    cta: 'Assinar o Pro',
    destaque: true,
    nota: 'No cartão, assinatura mensal sem fidelidade ou taxa de cancelamento. No Pix, 30 dias sem renovação.',
    itens: [
      { texto: 'Contratos ilimitados e sem marca d’água', incluido: true },
      { texto: 'Sua logo nos PDFs', incluido: true },
      { texto: 'Empresa e clientes salvos para reutilizar com 1 clique', incluido: true },
    ],
  },
];

async function invokePagamentos(body: Record<string, unknown>) {
  const { data, error } = await supabase.functions.invoke('pagamentos', { body });
  if (error) {
    const details = error instanceof FunctionsHttpError ? await error.context.text() : error.message;
    console.error('pagamentos falhou:', details);
    throw new Error(details);
  }
  return data;
}

function friendlyPaymentError(details: string) {
  if (details.includes('13253') || details.includes('key enabled for QR')) {
    return 'Para receber por Pix, cadastre uma chave Pix na sua conta do Mercado Pago.';
  }
  if (details.includes('payer_email') || details.includes('payer.email')) {
    return 'Revise o e-mail da sua conta antes de iniciar o pagamento.';
  }
  return 'Não foi possível iniciar o pagamento agora. Tente novamente ou fale conosco no WhatsApp.';
}

function expirationOf(order: CheckoutOrder) {
  const explicit = order.pix_expires_at ? new Date(order.pix_expires_at).getTime() : 0;
  if (explicit) return explicit;
  const created = new Date(order.created_at).getTime();
  return (created || Date.now()) + 30 * 60 * 1000;
}

function formatCountdown(seconds: number) {
  const minutes = Math.floor(seconds / 60).toString().padStart(2, '0');
  const rest = Math.floor(seconds % 60).toString().padStart(2, '0');
  return `${minutes}:${rest}`;
}

export function UpgradeDialog({ open, onOpenChange, reason, initialOrderId }: Props) {
  const queryClient = useQueryClient();
  const [etapa, setEtapa] = useState<Etapa>('planos');
  const [produto, setProduto] = useState<Produto>('avulso');
  const [order, setOrder] = useState<CheckoutOrder | null>(null);
  const [busy, setBusy] = useState<'load' | Metodo | 'status' | null>(null);
  const [copied, setCopied] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(30 * 60);
  const celebrated = useRef<string | null>(null);

  const finishPaid = useCallback((id: string) => {
    setOrder((current) => current ? { ...current, status: 'paid' } : current);
    setEtapa('sucesso');
    queryClient.invalidateQueries({ queryKey: ['plan'] });
    queryClient.invalidateQueries({ queryKey: ['pagamentos'] });
    if (celebrated.current !== id) {
      celebrated.current = id;
      toast.success('Pagamento confirmado! Seus benefícios já estão ativos.');
    }
  }, [queryClient]);

  const checkStatus = useCallback(async (id: string, force = false) => {
    try {
      const data = await invokePagamentos({ action: 'status', id, force });
      const status = String(data?.status ?? 'pending');
      setOrder((current) => current?.id === id ? { ...current, status } : current);
      if (status === 'paid') finishPaid(id);
      return status;
    } catch (error) {
      console.error('Falha ao consultar status:', error);
      return null;
    }
  }, [finishPaid]);

  useEffect(() => {
    if (!open) {
      celebrated.current = null;
      return;
    }
    setCopied(false);
    if (!initialOrderId) {
      setEtapa('planos');
      setOrder(null);
      setBusy(null);
      return;
    }

    let active = true;
    async function loadOrder() {
      setBusy('load');
      const { data, error } = await supabase.from('pagamentos').select('*').eq('id', initialOrderId).maybeSingle();
      if (!active) return;
      setBusy(null);
      if (error || !data || !['avulso', 'pro'].includes(data.produto) || !['pix', 'cartao'].includes(data.metodo)) {
        toast.error('Não encontramos este pedido na sua conta.');
        return;
      }
      const loaded = data as CheckoutOrder;
      setOrder(loaded);
      setProduto(loaded.produto);
      if (loaded.status === 'paid') finishPaid(loaded.id);
      else {
        setEtapa(loaded.metodo === 'pix' ? 'pix' : 'cartao');
        void checkStatus(loaded.id, true);
      }
    }
    void loadOrder();
    return () => { active = false; };
  }, [open, initialOrderId, checkStatus, finishPaid]);

  useEffect(() => {
    if (!open || !order?.id || !['pix', 'cartao'].includes(etapa) || order.status === 'paid') return;
    const interval = window.setInterval(() => void checkStatus(order.id), 5000);
    return () => window.clearInterval(interval);
  }, [open, order?.id, order?.status, etapa, checkStatus]);

  useEffect(() => {
    if (!open || etapa !== 'pix' || !order) return;
    const update = () => setSecondsLeft(Math.max(0, Math.ceil((expirationOf(order) - Date.now()) / 1000)));
    update();
    const interval = window.setInterval(update, 1000);
    return () => window.clearInterval(interval);
  }, [open, etapa, order]);

  async function startPayment(selectedProduct: Produto, metodo: Metodo) {
    setBusy(metodo);
    try {
      const data = await invokePagamentos({
        action: 'create',
        produto: selectedProduct,
        metodo,
        origin: window.location.origin,
      });
      if (!data?.id) throw new Error('Pedido não criado');
      const created: CheckoutOrder = {
        id: data.id,
        produto: selectedProduct,
        metodo,
        status: 'pending',
        created_at: new Date().toISOString(),
        checkout_url: data.checkout_url,
        pix_qr_code: data.pix_qr_code,
        pix_qr_base64: data.pix_qr_base64,
        pix_expires_at: data.expires_at,
      };
      setOrder(created);
      if (metodo === 'pix') {
        setEtapa('pix');
      } else {
        if (!data.checkout_url) throw new Error('Checkout não retornado');
        setEtapa('cartao');
        window.location.assign(data.checkout_url);
      }
    } catch (error) {
      toast.error(friendlyPaymentError(error instanceof Error ? error.message : String(error)));
    } finally {
      setBusy(null);
    }
  }

  async function copyPix() {
    if (!order?.pix_qr_code) return;
    try {
      await navigator.clipboard.writeText(order.pix_qr_code);
      setCopied(true);
      toast.success('Código Pix copiado!');
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      toast.error('Não foi possível copiar automaticamente. Selecione o código abaixo.');
    }
  }

  const selectedOption = opcoes.find((option) => option.produto === produto)!;
  const expired = etapa === 'pix' && secondsLeft <= 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[92vh] overflow-y-auto">
        {etapa === 'planos' && (
          <>
            <DialogHeader>
              <DialogTitle>Libere mais com o Blinscopo</DialogTitle>
              <DialogDescription>{reason ?? 'Escolha a opção que combina com você.'}</DialogDescription>
            </DialogHeader>
            <div className="grid sm:grid-cols-2 gap-3">
              {opcoes.map((option) => (
                <div key={option.nome} className={`rounded-lg p-4 flex flex-col ${option.destaque ? 'border-2 border-primary' : 'border'}`}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium">{option.nome}</span>
                    {option.destaque && <Badge>Mais completo</Badge>}
                  </div>
                  <div className="mt-2">
                    <span className="text-2xl font-semibold">{option.preco}</span>{' '}
                    <span className="text-xs text-muted-foreground">{option.sufixo}</span>
                  </div>
                  <ul className="mt-3 space-y-2 flex-1">
                    {option.itens.map((item) => (
                      <li key={item.texto} className="text-sm flex gap-2">
                        {item.incluido
                          ? <Check className="h-4 w-4 mt-0.5 text-success shrink-0" />
                          : <X className="h-4 w-4 mt-0.5 text-muted-foreground shrink-0" />}
                        <span className={item.incluido ? '' : 'text-muted-foreground'}>{item.texto}</span>
                      </li>
                    ))}
                  </ul>
                  <p className="text-xs text-muted-foreground mt-4">{option.nota}</p>
                  <Button className="mt-4" variant={option.destaque ? 'default' : 'outline'} onClick={() => {
                    setProduto(option.produto);
                    setEtapa('metodo');
                  }}>
                    {option.cta}
                  </Button>
                </div>
              ))}
            </div>
          </>
        )}

        {etapa === 'metodo' && (
          <>
            <DialogHeader>
              <DialogTitle>Como você prefere pagar?</DialogTitle>
              <DialogDescription>
                {selectedOption.nome} · {selectedOption.preco} {selectedOption.sufixo}
              </DialogDescription>
            </DialogHeader>
            <div className="grid sm:grid-cols-2 gap-3">
              <Button variant="outline" className="h-auto p-5 justify-start" disabled={!!busy} onClick={() => void startPayment(produto, 'pix')}>
                {busy === 'pix' ? <Loader2 className="h-6 w-6 animate-spin" /> : <QrCode className="h-6 w-6" />}
                <span className="text-left">
                  <span className="block font-medium">Pix</span>
                  <span className="block text-xs font-normal text-muted-foreground mt-1">QR Code e Copia e Cola</span>
                  {produto === 'pro' && <span className="block text-xs font-normal text-muted-foreground mt-1">30 dias, sem renovação</span>}
                </span>
              </Button>
              <Button variant="outline" className="h-auto p-5 justify-start" disabled={!!busy} onClick={() => void startPayment(produto, 'cartao')}>
                {busy === 'cartao' ? <Loader2 className="h-6 w-6 animate-spin" /> : <CreditCard className="h-6 w-6" />}
                <span className="text-left">
                  <span className="block font-medium">Cartão</span>
                  <span className="block text-xs font-normal text-muted-foreground mt-1">Checkout seguro do Mercado Pago</span>
                  <span className="block text-xs font-normal text-muted-foreground mt-1">
                    {produto === 'pro' ? 'Renovação mensal automática' : 'Pagamento único'}
                  </span>
                </span>
              </Button>
            </div>
            <p className="text-xs text-muted-foreground flex gap-2 items-start">
              <ShieldCheck className="h-4 w-4 shrink-0" />
              O Blinscopo não pede nem armazena os dados do seu cartão.
            </p>
            <Button variant="ghost" size="sm" className="self-start" onClick={() => setEtapa('planos')}>
              <ArrowLeft className="h-4 w-4" /> Voltar aos planos
            </Button>
          </>
        )}

        {etapa === 'pix' && order && (
          <>
            <DialogHeader>
              <DialogTitle>Pague com Pix</DialogTitle>
              <DialogDescription>
                {selectedOption.nome} · Abra o aplicativo do seu banco e escaneie o QR Code ou use o Copia e Cola.
              </DialogDescription>
            </DialogHeader>
            <div className="flex flex-col items-center gap-4">
              {order.pix_qr_base64 ? (
                <img className="w-52 h-52 border rounded-lg bg-card p-2" src={`data:image/png;base64,${order.pix_qr_base64}`} alt="QR Code do Pix" />
              ) : (
                <div className="w-52 h-52 border rounded-lg flex items-center justify-center text-center text-sm text-muted-foreground p-4">
                  QR Code indisponível. Use o código Copia e Cola abaixo.
                </div>
              )}
              <div className={`flex items-center gap-2 text-sm ${expired ? 'text-destructive' : 'text-muted-foreground'}`}>
                <Clock className="h-4 w-4" />
                {expired ? 'Este Pix expirou' : `Expira em ${formatCountdown(secondsLeft)}`}
              </div>
              {order.pix_qr_code && (
                <div className="w-full space-y-2">
                  <textarea aria-label="Código Pix Copia e Cola" readOnly value={order.pix_qr_code} className="w-full h-20 resize-none rounded-md border bg-secondary p-3 text-xs font-mono" onFocus={(event) => event.target.select()} />
                  <Button className="w-full" onClick={() => void copyPix()} disabled={expired}>
                    {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                    {copied ? 'Código copiado' : 'Copiar código Pix'}
                  </Button>
                </div>
              )}
              {expired ? (
                <Button variant="outline" onClick={() => void startPayment(produto, 'pix')} disabled={!!busy}>
                  {busy === 'pix' ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                  Gerar novo Pix
                </Button>
              ) : (
                <p className="text-xs text-muted-foreground flex items-center gap-2">
                  <Loader2 className="h-3 w-3 animate-spin" /> Verificando o pagamento automaticamente.
                </p>
              )}
              <Button variant="ghost" size="sm" onClick={() => setEtapa('metodo')}>Trocar forma de pagamento</Button>
            </div>
          </>
        )}

        {etapa === 'cartao' && order && (
          <>
            <DialogHeader>
              <DialogTitle>{produto === 'pro' ? 'Assinatura Pro Mensal' : 'Pagamento com cartão'}</DialogTitle>
              <DialogDescription>
                {produto === 'pro'
                  ? 'Conclua a autorização no Mercado Pago usando o mesmo e-mail da sua conta Blinscopo.'
                  : 'Conclua o pagamento no ambiente seguro do Mercado Pago.'}
              </DialogDescription>
            </DialogHeader>
            <div className="rounded-lg border p-5 space-y-4 text-center">
              <CreditCard className="h-9 w-9 mx-auto" />
              <p className="text-sm text-muted-foreground">
                {order.status === 'cancelled'
                  ? 'Esta assinatura foi cancelada. Seu acesso continua até o fim do período já pago.'
                  : order.status === 'paused'
                    ? 'Esta assinatura está pausada. Seu acesso continua até o fim do período já pago.'
                    : 'Depois de concluir, volte ao Blinscopo. A confirmação é consultada no Mercado Pago antes de liberar os benefícios.'}
              </p>
              {order.checkout_url && ['pending', 'failed'].includes(order.status) && (
                <Button asChild className="w-full">
                  <a href={order.checkout_url}>Abrir checkout seguro</a>
                </Button>
              )}
              <Button variant="outline" className="w-full" disabled={busy === 'status'} onClick={async () => {
                setBusy('status');
                await checkStatus(order.id, true);
                setBusy(null);
              }}>
                {busy === 'status' ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                Já concluí, verificar agora
              </Button>
            </div>
          </>
        )}

        {etapa === 'sucesso' && (
          <div className="relative py-8 text-center overflow-hidden">
            <div aria-hidden="true" className="payment-confetti">
              {Array.from({ length: 12 }).map((_, index) => (
                <span key={index} className={`payment-confetti-piece ${index % 3 === 0 ? 'bg-success' : index % 3 === 1 ? 'bg-primary' : 'bg-muted-foreground'}`} style={{ left: `${6 + index * 8}%`, animationDelay: `${index * 45}ms` }} />
              ))}
            </div>
            <CheckCircle2 className="h-16 w-16 text-success mx-auto" />
            <DialogTitle className="mt-5">Pagamento confirmado!</DialogTitle>
            <DialogDescription className="mt-2 max-w-sm mx-auto">
              Seus benefícios já estão ativos. {produto === 'avulso' ? 'Você recebeu 3 contratos sem marca d’água.' : 'Seu Plano Pro está liberado.'}
            </DialogDescription>
            <Button className="mt-6" onClick={() => onOpenChange(false)}>
              <BadgeCheck className="h-4 w-4" /> Continuar usando o Blinscopo
            </Button>
          </div>
        )}

        {busy === 'load' && (
          <div className="py-10 text-center text-sm text-muted-foreground flex items-center justify-center gap-2">
            <Loader2 className="h-4 w-4 animate-spin" /> Consultando seu pedido...
          </div>
        )}

        {etapa !== 'sucesso' && busy !== 'load' && (
          <a href={SUPPORT_URL} target="_blank" rel="noreferrer" className="text-xs text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 self-center">
            <MessageCircle className="h-3.5 w-3.5" /> Dúvidas sobre o plano? Fale conosco no WhatsApp
          </a>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function ProBadge() {
  return <Badge variant="secondary" className="text-[10px] px-1.5 py-0 font-mono">PRO</Badge>;
}
