# Roadmap

## Aprimoramentos dos planos
- [ ] Isentar administradores de cotas e liberar recursos Pro
- [ ] Conceder e remover VIP de cortesia no painel sem dar acesso administrativo
- [ ] Revisar cards e alinhar Avulso a R$ 9,99 por 1 crédito
- [ ] Gratuito: 1 contrato completo e 2 básicos por mês, com regras de IA e marca d'água
- [ ] Adicionar Voltar e Escape na entrada/cadastro
- [ ] Verificar concessão de VIP, cotas e navegação

## Concluído
- [x] Criar tabela `profiles` + trigger de cadastro automático
- [x] Painel Admin exclusivo, com métricas, contas e transferência de propriedade
- [x] Etapa 1: landing page pública
- [x] Etapa 2: limites do plano gratuito, créditos Avulso, Pro e marca d'água

## Fechamento da Etapa 3
- [x] Corrigir orientação e erro de senha fraca no cadastro
- [x] Revisar textos e ícones dos planos na landing e no modal
- [x] Ligar o modal ao backend de pagamentos, com Pix, cartão, retorno e confirmação visual
- [x] Pro mensal recorrente no cartão e Pro de 30 dias sem renovação no Pix
- [x] Retorno ao Gratuito após a vigência, sem apagar dados ou contratos
- [x] Exibir histórico de pagamentos nas Configurações
- [x] Atualizar contadores e benefícios sem recarregar a página
- [x] Adicionar canal de suporte no modal com o WhatsApp informado
- [x] Organizar metadados sociais para troca simples do domínio
- [x] Implantar funções e testar regras e fluxos sem criar cobranças reais
- [x] Solicitar publicação da versão final no endereço público

## Configuração externa necessária
- [ ] No Mercado Pago, ativar o evento “Planos e assinaturas” nos Webhooks com o endereço da função `mercadopago-webhook` disponível no Backend (ação do usuário no painel do Mercado Pago)
- [ ] Fazer a primeira compra real controlada quando desejar (não executada para evitar cobrança sem autorização)
