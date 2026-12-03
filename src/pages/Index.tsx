import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ShieldCheck, Clock, Hammer, Palette, Wrench, Check, MessageCircleWarning, Ban, X } from 'lucide-react';

const nichos = [
  { icon: Hammer, titulo: 'Reformas e Manutenção', clausulas: [
    ['Sinal de pagamento', '50% antes do início da obra; materiais só após o sinal.'],
    ['Garantia', '90 dias sobre a mão de obra, exceto mau uso.'],
    ['Multa por atraso', '2% + juros de 1% ao mês sobre parcelas vencidas.'],
  ] },
  { icon: Palette, titulo: 'Design e Social Media', clausulas: [
    ['Limite de alterações', 'Até 2 rodadas de ajustes; extras cobradas à parte.'],
    ['Sinal de pagamento', '40% para iniciar; arquivos finais após quitação.'],
    ['Fora do escopo', 'Impulsionamento, fotos e textos não estão inclusos.'],
  ] },
  { icon: Wrench, titulo: 'Serviços Técnicos e TI', clausulas: [
    ['Garantia', '30 dias para o serviço executado.'],
    ['Limite de escopo', 'Visitas extras e novos equipamentos são aditivos.'],
    ['Multa por atraso', 'Suspensão do suporte após 10 dias sem pagamento.'],
  ] },
];

type PlanFeature = { texto: string; incluido: boolean };
const planos: Array<{
  nome: string;
  preco: string;
  sufixo: string;
  destaque: boolean;
  cta: string;
  itens: PlanFeature[];
  nota?: string;
}> = [
  {
    nome: 'Gratuito', preco: 'R$ 0', sufixo: '', destaque: false, cta: 'Começar grátis',
    itens: [
      { texto: 'Até 2 contratos por mês', incluido: true },
      { texto: 'Marca d’água discreta no rodapé do PDF', incluido: false },
      { texto: 'Sem salvar dados da empresa e clientes', incluido: false },
      { texto: 'Sem logo própria', incluido: false },
    ],
  },
  {
    nome: 'Passe Avulso', preco: 'R$ 14,90', sufixo: 'pagamento único', destaque: false, cta: 'Quero o Avulso',
    itens: [
      { texto: '3 contratos sem marca d’água', incluido: true },
      { texto: 'Não salva dados da empresa e clientes', incluido: false },
      { texto: 'Sem logo própria', incluido: false },
    ],
    nota: 'Compra pontual, sem mensalidade e sem renovação automática.',
  },
  {
    nome: 'Pro Mensal', preco: 'R$ 39,90', sufixo: '/mês', destaque: true, cta: 'Assinar o Pro',
    itens: [
      { texto: 'Contratos ilimitados e sem marca d’água', incluido: true },
      { texto: 'Sua própria logo nos PDFs', incluido: true },
      { texto: 'Empresa e clientes salvos para reutilizar com 1 clique', incluido: true },
    ],
    nota: 'Assinatura mensal no cartão: cancele quando quiser, sem fidelidade ou taxa. No Pix, 30 dias sem renovação.',
  },
];

const CTA = '/auth?tab=signup';

export default function Index() {
  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">
          <span className="font-semibold tracking-tight flex items-center gap-2"><ShieldCheck className="h-5 w-5" />Blinscopo</span>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" asChild><Link to="/auth">Entrar</Link></Button>
            <Button size="sm" asChild><Link to={CTA}>Começar grátis</Link></Button>
          </div>
        </div>
      </header>

      <section className="max-w-5xl mx-auto px-4 sm:px-6 py-16 sm:py-24 text-center animate-fade-in">
        <Badge variant="secondary" className="mb-6">Para prestadores de serviço autônomos</Badge>
        <h1 className="text-4xl sm:text-5xl font-semibold tracking-tight max-w-3xl mx-auto leading-tight">
          Contrato blindado em menos de 2 minutos. Chega de calote e retrabalho.
        </h1>
        <p className="text-lg text-muted-foreground mt-6 max-w-2xl mx-auto">
          Combinou pelo WhatsApp e o cliente sumiu? Pediu “só mais um ajuste” pela décima vez?
          O Blinscopo deixa claro o que está incluso, o que fica de fora e quando você recebe.
        </p>
        <div className="mt-8 flex flex-col items-center gap-3">
          <Button size="lg" asChild><Link to={CTA}>Gerar meu primeiro contrato grátis</Link></Button>
          <span className="text-sm text-muted-foreground">Sem cartão de crédito</span>
        </div>
        <div className="mt-14 grid sm:grid-cols-3 gap-4 text-left">
          {[
            [MessageCircleWarning, 'Fim do “combinado” no WhatsApp', 'Tudo por escrito, com cláusulas claras.'],
            [Ban, 'Limite de alterações', 'Pedidos extras viram cobrança, não favor.'],
            [Clock, 'Pronto em minutos', 'Escolha os serviços e a IA escreve as cláusulas.'],
          ].map(([Icon, titulo, descricao]: any) => (
            <div key={titulo} className="stat-card">
              <Icon className="h-5 w-5 mb-3" />
              <div className="font-medium">{titulo}</div>
              <p className="text-sm text-muted-foreground mt-1">{descricao}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="border-t bg-card">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-16">
          <h2 className="text-2xl sm:text-3xl text-center">Modelos prontos para o seu ramo</h2>
          <p className="text-muted-foreground text-center mt-2">Cláusulas de proteção que já vêm no contrato.</p>
          <div className="grid md:grid-cols-3 gap-4 mt-10">
            {nichos.map(({ icon: Icon, titulo, clausulas }) => (
              <div key={titulo} className="border rounded-lg p-6 bg-background">
                <div className="flex items-center gap-2 font-medium"><Icon className="h-5 w-5" />{titulo}</div>
                <ul className="mt-4 space-y-3">
                  {clausulas.map(([nome, texto]) => (
                    <li key={nome} className="text-sm">
                      <span className="font-mono text-xs uppercase text-muted-foreground">{nome}</span>
                      <p className="mt-0.5">{texto}</p>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="max-w-5xl mx-auto px-4 sm:px-6 py-16">
        <h2 className="text-2xl sm:text-3xl text-center">Planos simples</h2>
        <p className="text-muted-foreground text-center mt-2">Comece grátis e só pague quando precisar de mais.</p>
        <div className="grid md:grid-cols-3 gap-4 mt-10 items-stretch">
          {planos.map((plano) => (
            <div key={plano.nome} className={`rounded-lg p-6 flex flex-col bg-card ${plano.destaque ? 'border-2 border-primary shadow-md' : 'border'}`}>
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium">{plano.nome}</span>
                {plano.destaque && <Badge>Mais completo</Badge>}
              </div>
              <div className="mt-4">
                <span className="text-3xl font-semibold">{plano.preco}</span>{' '}
                <span className="text-sm text-muted-foreground">{plano.sufixo}</span>
              </div>
              <ul className="mt-6 space-y-3 flex-1">
                {plano.itens.map((item) => (
                  <li key={item.texto} className="text-sm flex gap-2">
                    {item.incluido
                      ? <Check className="h-4 w-4 mt-0.5 text-success shrink-0" />
                      : <X className="h-4 w-4 mt-0.5 text-muted-foreground shrink-0" />}
                    <span className={item.incluido ? '' : 'text-muted-foreground'}>{item.texto}</span>
                  </li>
                ))}
              </ul>
              {plano.nota && <p className="text-xs text-muted-foreground mt-5">{plano.nota}</p>}
              <Button className="mt-6" variant={plano.destaque ? 'default' : 'outline'} asChild><Link to={CTA}>{plano.cta}</Link></Button>
            </div>
          ))}
        </div>
      </section>

      <footer className="border-t py-8 text-center text-sm text-muted-foreground">© {new Date().getFullYear()} Blinscopo — Blindagem de escopo para quem presta serviço.</footer>
    </div>
  );
}
