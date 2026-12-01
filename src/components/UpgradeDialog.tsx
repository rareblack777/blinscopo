import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Check } from 'lucide-react';
import { toast } from 'sonner';

interface Props { open: boolean; onOpenChange: (v: boolean) => void; reason?: string }

const opcoes = [
  { nome: 'Passe Avulso', preco: 'R$ 14,90', sufixo: 'pagamento único', itens: ['3 contratos', "Sem marca d'água", 'Sem assinatura'] },
  { nome: 'Plano Pro', preco: 'R$ 39,90', sufixo: '/mês', destaque: true, itens: ['Contratos ilimitados', "Sem marca d'água", 'Sua logo no contrato', 'Dados de empresa e clientes salvos'] },
];

export function UpgradeDialog({ open, onOpenChange, reason }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Libere mais com o Blinscopo</DialogTitle>
          <DialogDescription>{reason ?? 'Escolha a opção que combina com você.'}</DialogDescription>
        </DialogHeader>
        <div className="grid sm:grid-cols-2 gap-3">
          {opcoes.map((o) => (
            <div key={o.nome} className={`rounded-lg p-4 flex flex-col ${o.destaque ? 'border-2 border-primary' : 'border'}`}>
              <div className="flex items-center justify-between"><span className="font-medium">{o.nome}</span>{o.destaque && <Badge>Pro</Badge>}</div>
              <div className="mt-2"><span className="text-2xl font-semibold">{o.preco}</span> <span className="text-xs text-muted-foreground">{o.sufixo}</span></div>
              <ul className="mt-3 space-y-1 flex-1">
                {o.itens.map((i) => <li key={i} className="text-sm flex gap-2"><Check className="h-4 w-4 mt-0.5 text-success shrink-0" />{i}</li>)}
              </ul>
              <Button className="mt-4" variant={o.destaque ? 'default' : 'outline'}
                onClick={() => toast.info('Pagamento disponível em breve.')}>
                Quero o {o.nome}
              </Button>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function ProBadge() {
  return <Badge variant="secondary" className="text-[10px] px-1.5 py-0 font-mono">PRO</Badge>;
}
