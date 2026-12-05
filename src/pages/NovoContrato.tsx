import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Layout } from '@/components/Layout';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { toast } from 'sonner';
import { FileText, Copy, Check, Download, Share2 } from 'lucide-react';
import jsPDF from 'jspdf';
import { useQueryClient } from '@tanstack/react-query';
import { usePlan } from '@/hooks/usePlan';
import { UpgradeDialog } from '@/components/UpgradeDialog';
import { canGenerate, canUseAI, usedThisMonth, isPro, FREE_LIMIT } from '@/lib/plan';
import type { Cliente, ModuloEscopo } from '@/types/database';

interface Configuracoes {
  nome_prestador: string | null;
  empresa: string | null;
  logo_data_url?: string | null;
}

export default function NovoContrato() {
  const navigate = useNavigate();
  const location = useLocation();
  const [manualCliente, setManualCliente] = useState('');
  const [manualPrestador, setManualPrestador] = useState('');
  const [generated, setGenerated] = useState<{ id: string; has_watermark: boolean; ai_enabled: boolean; texto_contrato: string | null } | null>(null);
  const generating = useRef(false);
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [modulos, setModulos] = useState<ModuloEscopo[]>([]);
  const [configuracoes, setConfiguracoes] = useState<Configuracoes | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const { data: plan, isLoading: planLoading } = usePlan();
  const pro = isPro(plan);
  const aiAllowed = generated?.ai_enabled ?? canUseAI(plan);
  const usableClientes = useMemo(() => pro ? clientes : [{ id: 'manual', nome: manualCliente, email: null, telefone: null, observacoes: null, created_at: '', user_id: '' }], [pro, clientes, manualCliente]);
  const prestador = useMemo(() => pro ? configuracoes : { nome_prestador: manualPrestador, empresa: null }, [pro, configuracoes, manualPrestador]);
  const queryClient = useQueryClient();
  const LIMIT_MSG = 'Você já usou os 3 contratos grátis deste mês. Escolha uma opção para continuar gerando.';

  // Form state
  const [selectedCliente, setSelectedCliente] = useState<string>('');
  const [selectedModulos, setSelectedModulos] = useState<Set<string>>(new Set());
  const [previewText, setPreviewText] = useState<string>('');

  useEffect(() => {
    async function fetchData() {
      const [clientesRes, modulosRes, configRes] = await Promise.all([
        supabase.from('clientes').select('*').order('nome'),
        supabase.from('modulos_escopo').select('*').order('titulo'),
        supabase.from('configuracoes').select('nome_prestador, empresa, logo_data_url').maybeSingle(),
      ]);

      setClientes(clientesRes.data || []);
      setModulos(modulosRes.data || []);
      setConfiguracoes(configRes.data);
      setLoading(false);
    }

    fetchData();
  }, []);

  // Generate preview when selections change
  useEffect(() => {
    if (!selectedCliente || selectedModulos.size === 0) {
      setPreviewText('');
      return;
    }

    const cliente = usableClientes.find((c) => c.id === selectedCliente);
    const modulosSelecionados = modulos.filter((m) => selectedModulos.has(m.id));

    if (!cliente) return;

    const valorTotal = modulosSelecionados.reduce((sum, m) => sum + Number(m.valor_padrao), 0);
    const dataEmissao = new Date().toLocaleDateString('pt-BR');

    // Determinar nome do prestador
    let nomePrestador = '[Configure seu nome em Configurações]';
    if (prestador?.empresa && prestador?.nome_prestador) {
      nomePrestador = `${prestador.empresa} (${prestador.nome_prestador})`;
    } else if (prestador?.empresa) {
      nomePrestador = prestador.empresa;
    } else if (prestador?.nome_prestador) {
      nomePrestador = prestador.nome_prestador;
    }

    const escopoDetalhado = modulosSelecionados
      .map((m) => {
        let text = `\n━━━ MÓDULO: ${m.titulo} (R$ ${Number(m.valor_padrao).toFixed(2)}) ━━━\n`;
        if (m.descricao) text += `\n${m.descricao}`;
        if (aiAllowed && m.clausula_ia) {
          text += `\n${m.clausula_ia}`;
        }
        return text;
      })
      .join('\n');

    const contratoTexto = `
============================================================
           MICRO-CONTRATO DE PRESTAÇÃO DE SERVIÇOS PROFISSIONAIS
============================================================

CONTRATANTE (CLIENTE): ${cliente.nome}
CONTRATADO (PRESTADOR): ${nomePrestador}

DATA DE EMISSÃO: ${dataEmissao}


--- I. INFORMAÇÕES GERAIS E VALOR ---

O presente Micro-Contrato é regido pelo escopo modular detalhado abaixo.
O valor total acordado para os serviços é de: R$ ${valorTotal.toFixed(2)}


--- II. DETALHAMENTO DE ESCOPO E CLÁUSULAS JURÍDICAS ---
${escopoDetalhado}


--- III. CLÁUSULA DE ENCERRAMENTO ---

Este documento substitui qualquer acordo prévio, garantindo que o
Contratado possua amparo contratual limitado ao escopo aqui definido.

A formalização deste contrato ocorre mediante o primeiro pagamento
do Contratante.

============================================================
`.trim();

    setPreviewText(contratoTexto);
  }, [selectedCliente, selectedModulos, usableClientes, modulos, prestador, aiAllowed]);

  useEffect(() => { setGenerated(null); }, [selectedCliente, selectedModulos, manualCliente, manualPrestador]);

  useEffect(() => {
    const duplicate = location.state?.duplicate;
    if (!duplicate || !pro || modulos.length === 0) return;
    setSelectedCliente(duplicate.cliente_id);
    setSelectedModulos(new Set((duplicate.modulos_json || []).map((m: { id: string }) => m.id)));
  }, [location.state, pro, modulos]);

  function toggleModulo(id: string) {
    const newSet = new Set(selectedModulos);
    if (newSet.has(id)) {
      newSet.delete(id);
    } else {
      newSet.add(id);
    }
    setSelectedModulos(newSet);
  }

  async function copyToClipboard() {
    const saved = await ensureGenerated();
    if (!saved) return;
    await navigator.clipboard.writeText(saved.texto_contrato ?? previewText);
    setCopied(true);
    toast.success('Contrato copiado!');
    setTimeout(() => setCopied(false), 2000);
  }

  // --- NOVA FUNÇÃO DE PDF PROFISSIONAL ---
  async function downloadPDF() {
    const saved = await ensureGenerated();
    if (!saved) return;
    // 1. Prepara os dados
    const cliente = usableClientes.find((c) => c.id === selectedCliente);
    const modulosSelecionados = modulos.filter((m) => selectedModulos.has(m.id));
    
    if (!cliente) {
        toast.error('Selecione um cliente primeiro');
        return;
    }

    const valorTotal = modulosSelecionados.reduce((sum, m) => sum + Number(m.valor_padrao), 0);

    // 2. Configura o documento
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth(); // 210mm
    const margin = 20;
    const contentWidth = pageWidth - (margin * 2);
    let y = 20; // Cursor vertical inicial

    // Função auxiliar para quebrar texto longo
    const addWrappedText = (text: string, fontSize: number = 10, fontType: string = 'normal', color: string = '#000000') => {
      doc.setFont('helvetica', fontType);
      doc.setFontSize(fontSize);
      doc.setTextColor(color);
      
      const lines = doc.splitTextToSize(text, contentWidth);
      
      // Verifica se cabe na página
      if (y + (lines.length * 5) > 280) {
        doc.addPage();
        y = 20;
      }
      
      doc.text(lines, margin, y);
      y += (lines.length * 5) + 2; // Avança o cursor
    };

    // --- CABEÇALHO ---
    doc.setFillColor(26, 26, 26); // Cor escura (quase preto)
    doc.rect(0, 0, pageWidth, 40, 'F'); // Faixa no topo
    
    doc.setTextColor(255, 255, 255); // Texto branco
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(18);
    doc.text('MICRO-CONTRATO DE SERVIÇOS', margin, 20);
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.text('Documento gerado via Blinscopo', margin, 28);

    if (pro && configuracoes?.logo_data_url) {
      doc.addImage(configuracoes.logo_data_url, configuracoes.logo_data_url.startsWith('data:image/png') ? 'PNG' : 'JPEG', pageWidth - 42, 6, 26, 26);
    }
    y = 55; // Pula a faixa escura

    // --- PARTES ---
    doc.setTextColor(0, 0, 0); // Volta para preto
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text('1. PARTES ENVOLVIDAS', margin, y);
    y += 8;

    // Caixa cinza para os dados
    doc.setFillColor(245, 245, 245);
    doc.setDrawColor(200, 200, 200);
    doc.rect(margin, y, contentWidth, 35, 'FD');
    
    y += 8;
    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.text('CONTRATANTE (CLIENTE):', margin + 5, y);
    doc.setFont('helvetica', 'normal');
    doc.text(cliente.nome.toUpperCase(), margin + 60, y);
    
    y += 8;
    doc.setFont('helvetica', 'bold');
    doc.text('CONTRATADO (PRESTADOR):', margin + 5, y);
    doc.setFont('helvetica', 'normal');
    // Pega o nome das configurações ou usa um placeholder
    const prestadorNome = prestador?.empresa || prestador?.nome_prestador || 'PRESTADOR DE SERVIÇOS';
    doc.text(prestadorNome.toUpperCase(), margin + 60, y);

    y += 8;
    doc.setFont('helvetica', 'bold');
    doc.text('DATA DE EMISSÃO:', margin + 5, y);
    doc.setFont('helvetica', 'normal');
    doc.text(new Date().toLocaleDateString('pt-BR'), margin + 60, y);

    y += 25; // Sai da caixa

    // --- ESCOPO (O CORAÇÃO) ---
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text('2. ESCOPO E VALORES', margin, y);
    y += 10;

    modulosSelecionados.forEach((modulo, index) => {
      // Verifica quebra de página antes de começar um módulo novo
      if (y > 250) {
        doc.addPage();
        y = 20;
      }

      // Título do Módulo
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.text(`2.${index + 1} ${modulo.titulo}`, margin, y);
      
      // Valor na direita
      const valorFormatado = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number(modulo.valor_padrao));
      doc.text(valorFormatado, pageWidth - margin - doc.getTextWidth(valorFormatado), y);
      
      y += 6;

      // Descrição do serviço
      if (modulo.descricao) {
        addWrappedText(modulo.descricao, 10, 'normal', '#444444');
        y += 2;
      }

      // Cláusula IA (Destaque)
      if (saved.ai_enabled && modulo.clausula_ia) {
        doc.setDrawColor(0, 0, 0);
        doc.setLineWidth(0.1);
        doc.line(margin, y, margin + 2, y + 10); // Linha vertical decorativa
        
        doc.setFont('courier', 'normal'); // Fonte monoespaçada para parecer "código/lei"
        const lines = doc.splitTextToSize(modulo.clausula_ia, contentWidth - 5);
        
        if (y + (lines.length * 4) > 280) { doc.addPage(); y = 20; }

        doc.setFontSize(9);
        doc.setTextColor(80, 80, 80);
        doc.text(lines, margin + 5, y + 4);
        y += (lines.length * 4) + 8;
      }

      y += 5; // Espaço entre módulos
    });

    // --- TOTAL ---
    y += 5;
    doc.setDrawColor(0, 0, 0);
    doc.line(margin, y, pageWidth - margin, y); // Linha separadora
    y += 10;
    
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.setTextColor(0, 0, 0);
    doc.text('VALOR TOTAL:', margin, y);
    
    const totalFormatado = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(valorTotal);
    doc.text(totalFormatado, pageWidth - margin - doc.getTextWidth(totalFormatado), y);

    // --- ASSINATURAS ---
    // Joga para o final da página (ou cria nova se não couber)
    if (y < 220) y = 240;
    else {
        doc.addPage();
        y = 240;
    }

    doc.setLineWidth(0.5);
    doc.line(margin, y, margin + 70, y); // Linha 1
    doc.line(pageWidth - margin - 70, y, pageWidth - margin, y); // Linha 2

    y += 5;
    doc.setFontSize(8);
    doc.text('CONTRATANTE', margin, y);
    doc.text('CONTRATADO', pageWidth - margin - 70, y);

    if (saved.has_watermark) {
      const pages = doc.getNumberOfPages();
      for (let i = 1; i <= pages; i++) {
        doc.setPage(i);
        doc.setFont('helvetica', 'italic');
        doc.setFontSize(8);
        doc.setTextColor(150, 150, 150);
        doc.text('Gerado gratuitamente via Blinscopo', pageWidth / 2, doc.internal.pageSize.getHeight() - 8, { align: 'center' });
      }
    }

    // Salva o arquivo
    const fileName = `Contrato-${cliente.nome.replace(/\s+/g, '-').toLowerCase()}.pdf`;
    doc.save(fileName);
    toast.success('PDF Profissional gerado!');
  }

  async function handleShare() {
    const saved = await ensureGenerated();
    if (!saved) return;
    const text = saved.texto_contrato ?? previewText;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
  }

  async function ensureGenerated() {
    if (generated) return generated;
    if (generating.current) return null;
    if (!selectedCliente || selectedModulos.size === 0 || (!pro && (!manualCliente.trim() || !manualPrestador.trim()))) {
      toast.error('Preencha cliente, prestador e selecione pelo menos um módulo');
      return null;
    }
    if (!canGenerate(plan)) { setUpgradeOpen(true); return null; }
    generating.current = true;
    setSaving(true);
    try {
      let clienteId = selectedCliente;
      if (!pro) {
        const { data: cliente, error } = await supabase.from('clientes').insert({ nome: manualCliente.trim() }).select('id').single();
        if (error) throw error;
        clienteId = cliente.id;
      }
      const selecionados = modulos.filter((m) => selectedModulos.has(m.id));
      const total = selecionados.reduce((sum, m) => sum + Number(m.valor_padrao), 0);
      const text = aiAllowed ? previewText : `${previewText}\n\nGerado gratuitamente via Blinscopo`;
      const { data, error } = await supabase.from('contratos').insert({
        cliente_id: clienteId,
        titulo: `Contrato ${usableClientes.find((c) => c.id === selectedCliente)?.nome} - R$ ${total.toFixed(2)}`,
        modulos_json: selecionados.map((m) => ({ id: m.id, titulo: m.titulo, valor: Number(m.valor_padrao), clausula: aiAllowed ? m.clausula_ia : null })),
        valor_total: total, texto_contrato: text,
      }).select('id, has_watermark, ai_enabled, texto_contrato').single();
      if (error) throw error;
      setGenerated(data);
      void queryClient.invalidateQueries({ queryKey: ['plan'] });
      return data;
    } catch (error) {
      const msg = error instanceof Error ? error.message : String((error as { message?: string }).message ?? error);
      if (msg.includes('LIMITE_PLANO_ATINGIDO')) setUpgradeOpen(true);
      else toast.error('Não foi possível gerar o contrato. Tente novamente.');
      return null;
    } finally { generating.current = false; setSaving(false); }
  }

  async function handleSave() {
    if (await ensureGenerated()) {
      toast.success('Contrato salvo com sucesso!');
      navigate('/contratos');
    }
  }

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    }).format(value);
  };

  const valorTotal = modulos
    .filter((m) => selectedModulos.has(m.id))
    .reduce((sum, m) => sum + Number(m.valor_padrao), 0);

  if (loading || planLoading) {
    return (
      <Layout>
        <div className="text-muted-foreground">Carregando...</div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="page-header">
        <h1 className="page-title">Novo Contrato</h1>
        <p className="page-subtitle">Selecione cliente e módulos para gerar o contrato</p>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Left: Selection */}
        <div className="space-y-6">
          {/* Client Selection */}
          <Card className="p-4">
            <Label className="mb-2 block">Cliente</Label>
            {!pro ? (
              <div className="space-y-3">
                <Input aria-label="Nome do cliente" placeholder="Nome do cliente" value={manualCliente} onChange={(e) => { setManualCliente(e.target.value); setSelectedCliente('manual'); }} />
                <Label htmlFor="manual-prestador">Nome do prestador</Label>
                <Input id="manual-prestador" placeholder="Seu nome ou empresa" value={manualPrestador} onChange={(e) => setManualPrestador(e.target.value)} />
                <p className="text-xs text-muted-foreground">Preencha os dados deste contrato. Reutilização de cadastros disponível no Pro.</p>
              </div>
            ) : clientes.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Nenhum cliente cadastrado. Cadastre um cliente primeiro.
              </p>
            ) : (
              <Select value={selectedCliente} onValueChange={setSelectedCliente}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecione um cliente" />
                </SelectTrigger>
                <SelectContent>
                  {clientes.map((cliente) => (
                    <SelectItem key={cliente.id} value={cliente.id}>
                      {cliente.nome}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </Card>

          {/* Module Selection */}
          <Card className="p-4">
            <div className="flex items-center justify-between mb-4">
              <Label>Módulos</Label>
              <span className="text-sm font-semibold">
                Total: {formatCurrency(valorTotal)}
              </span>
            </div>

            {modulos.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Nenhum módulo cadastrado. Crie módulos primeiro.
              </p>
            ) : (
              <div className="space-y-3">
                {modulos.map((modulo) => (
                  <div
                    key={modulo.id}
                    className="flex items-start gap-3 p-3 rounded-md border bg-card hover:bg-accent/50 transition-colors cursor-pointer"
                    onClick={() => toggleModulo(modulo.id)}
                  >
                    <Checkbox
                      checked={selectedModulos.has(modulo.id)}
                      onCheckedChange={() => toggleModulo(modulo.id)}
                    />
                    <div className="flex-1">
                      <div className="font-medium">{modulo.titulo}</div>
                      <div className="text-sm text-success">
                        {formatCurrency(Number(modulo.valor_padrao))}
                      </div>
                      {modulo.descricao && (
                        <p className="text-xs text-muted-foreground mt-1">
                          {modulo.descricao}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        {/* Right: Preview */}
        <div className="space-y-4">
          <Card className="p-4">
            <div className="flex items-center justify-between mb-4">
              <Label className="flex items-center gap-2">
                <FileText className="h-4 w-4" />
                Pré-visualização
              </Label>
              {previewText && (
                <Button variant="secondary" size="sm" onClick={copyToClipboard}>
                  {copied ? (
                    <>
                      <Check className="h-4 w-4 mr-1" />
                      Copiado
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4 mr-1" />
                      Copiar
                    </>
                  )}
                </Button>
              )}
            </div>

            {previewText ? (
              <pre className="text-xs font-mono bg-secondary p-4 rounded-md overflow-x-auto whitespace-pre-wrap max-h-[500px] overflow-y-auto">
                {previewText}
              </pre>
            ) : (
              <div className="text-sm text-muted-foreground text-center py-8">
                Selecione um cliente e módulos para ver a pré-visualização
              </div>
            )}
          </Card>

          {previewText && plan && (
            <p className="text-xs text-muted-foreground">
              {isPro(plan) ? (plan.is_admin ? 'Administrador: VIP isento e ilimitado.' : plan.vip_courtesy ? 'VIP de cortesia: contratos ilimitados.' : 'Plano Pro: contratos ilimitados.')
                : plan.avulso_credits > 0 ? `Passe Avulso: ${plan.avulso_credits} contrato(s) restante(s).`
                : `Plano Grátis: ${Math.min(usedThisMonth(plan), FREE_LIMIT)} de ${FREE_LIMIT} contratos usados este mês. ${aiAllowed ? 'Próximo contrato completo, sem marca d’água.' : 'Próximo contrato básico, com marca d’água e sem IA.'}`}
              {!isPro(plan) && <button className="underline ml-1" onClick={() => setUpgradeOpen(true)}>Ver planos</button>}
            </p>
          )}

          {previewText && (
            <div className="flex flex-col sm:flex-row gap-2">
              <Button className="flex-1" onClick={handleSave} disabled={saving || !plan}>
                {saving ? 'Salvando...' : 'Salvar Contrato'}
              </Button>
              <Button variant="secondary" onClick={() => void downloadPDF()} disabled={saving || !plan}>
                <Download className="h-4 w-4 mr-2" />
                PDF
              </Button>
              <Button variant="outline" onClick={() => void handleShare()} disabled={saving || !plan}>
                <Share2 className="h-4 w-4 mr-2" />
                Compartilhar
              </Button>
            </div>
          )}
        </div>
      </div>
      <UpgradeDialog open={upgradeOpen} onOpenChange={setUpgradeOpen} reason={canGenerate(plan) ? undefined : LIMIT_MSG} />
    </Layout>
  );
}