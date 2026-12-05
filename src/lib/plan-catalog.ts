import { CheckCircle2, Gift, FileText, Info, Sparkles, Clock, CreditCard, Infinity, Image, Copy, MessageCircle, ShieldCheck } from 'lucide-react';
import { AVULSO_PRICE } from './plan';

export const PLAN_CATALOG = [
  {
    produto: 'free', nome: 'Gratuito', preco: 'R$ 0', sufixo: '', destaque: false, cta: 'Começar grátis',
    nota: 'O contrato completo inclui IA. Os dois contratos básicos não incluem cláusulas de IA.',
    itens: [
      { icon: CheckCircle2, texto: '1 contrato completo por mês sem marca d’água' },
      { icon: Gift, texto: '+2 contratos com marca d’água Blinscopo e sem cláusula IA' },
      { icon: FileText, texto: 'Baixe o PDF ou compartilhe o texto pelo WhatsApp' },
      { icon: Info, texto: 'Preenchimento dos dados a cada novo contrato' },
    ],
  },
  {
    produto: 'avulso', nome: 'Passe Avulso', preco: AVULSO_PRICE.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }),
    sufixo: 'compra única', destaque: false, cta: 'Quero o Avulso', nota: '1 crédito para usar quando precisar. Sem renovação automática.',
    itens: [
      { icon: Sparkles, texto: '1 contrato adicional sem marca d’água' },
      { icon: Clock, texto: 'Crédito não expira: use quando quiser' },
      { icon: CreditCard, texto: 'Pagamento único no Pix ou cartão, sem mensalidade' },
    ],
  },
  {
    produto: 'pro', nome: 'Pro Mensal', preco: 'R$ 39,90', sufixo: '/mês', destaque: true, cta: 'Assinar o Pro',
    nota: 'Cartão: renovação mensal. Pix: 30 dias de acesso, sem renovação automática.',
    itens: [
      { icon: Infinity, texto: 'Contratos ilimitados e sem marca d’água' },
      { icon: Image, texto: 'Sua logo própria em todos os PDFs' },
      { icon: Copy, texto: 'Clientes salvos e duplicação de contratos em 1 clique' },
      { icon: MessageCircle, texto: 'Cláusulas completas e atendimento pelo WhatsApp' },
      { icon: ShieldCheck, texto: 'Cancele quando quiser, sem fidelidade' },
    ],
  },
] as const;