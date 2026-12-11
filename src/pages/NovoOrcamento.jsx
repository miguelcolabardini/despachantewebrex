import { useState, useEffect, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { ArrowLeft, Printer } from 'lucide-react';
import { toast } from 'sonner';
import { resolveEmpresaId } from '@/utils/tenantHelper';
import { format } from 'date-fns';
import ItensServico from '@/components/orcamento/ItensServico';
import { gerarOrcamentoPDF } from '@/utils/gerarOrcamentoPDF';
import { totalOrcamento } from '@/utils/orcamentoCalculo';

const defaultForm = () => ({
  numero_orcamento: null,
  data: format(new Date(), 'yyyy-MM-dd'),
  ficha: '',
  operador: '',
  placa: '',
  marca_modelo: '',
  renavam: '',
  chassis: '',
  pgu_registro: '',
  nome_cliente: '',
  endereco: '',
  cidade: '',
  fone: '',
  contato: '',
  desconto: 0,
  validade_dias: 15,
  condicoes_pagamento: '',
  observacoes: '',
});

export default function NovoOrcamento() {
  const navigate = useNavigate();
  const { id } = useParams();
  const qc = useQueryClient();
  const canvasRef = useRef(null);
  const [drawing, setDrawing] = useState(false);
  const [hasSignature, setHasSignature] = useState(false);

  const [form, setForm] = useState(defaultForm());
  const [itens, setItens] = useState([]);

  // Carregar dados do usuário logado
  useEffect(() => {
    base44.auth.me().then(u => {
      if (u?.full_name) setForm(f => ({ ...f, operador: u.full_name }));
      const eid = resolveEmpresaId(u);
      if (eid) setForm(f => ({ ...f, empresa_id: eid }));
    }).catch(() => {});
  }, []);

  // Se edição, carregar orçamento
  const { data: orcamento } = useQuery({
    queryKey: ['orcamento', id],
    queryFn: () => base44.entities.Orcamento.filter({ id }),
    select: d => d[0],
    enabled: !!id,
  });

  useEffect(() => {
    if (orcamento) {
      setForm({
        numero_orcamento: orcamento.numero_orcamento,
        data: orcamento.data || format(new Date(), 'yyyy-MM-dd'),
        ficha: orcamento.ficha || '',
        operador: orcamento.operador || '',
        placa: orcamento.placa || '',
        marca_modelo: orcamento.marca_modelo || '',
        renavam: orcamento.renavam || '',
        chassis: orcamento.chassis || '',
        pgu_registro: orcamento.pgu_registro || '',
        nome_cliente: orcamento.nome_cliente || '',
        endereco: orcamento.endereco || '',
        cidade: orcamento.cidade || '',
        fone: orcamento.fone || '',
        contato: orcamento.contato || '',
        desconto: orcamento.desconto || 0,
        validade_dias: orcamento.validade_dias || 15,
        condicoes_pagamento: orcamento.condicoes_pagamento || '',
        observacoes: orcamento.observacoes || '',
      });
      setItens(orcamento.itens || []);
    }
  }, [orcamento]);

  // Próximo número de orçamento
  const { data: allOrc = [] } = useQuery({
    queryKey: ['orcamentos'],
    queryFn: () => base44.entities.Orcamento.list('-numero_orcamento', 1),
    enabled: !id,
  });

  useEffect(() => {
    if (!id && allOrc.length > 0) {
      const maxNum = Math.max(...allOrc.map(o => o.numero_orcamento || 12282));
      setForm(f => ({ ...f, numero_orcamento: maxNum + 1 }));
    } else if (!id) {
      setForm(f => ({ ...f, numero_orcamento: 12283 }));
    }
  }, [allOrc, id]);

  const calcTotal = () => totalOrcamento(itens, form.desconto);

  const montarPayload = (data) => ({
    ...data,
    desconto: Number(data.desconto) || 0,
    validade_dias: Number(data.validade_dias) > 0 ? Number(data.validade_dias) : 15,
    itens,
    total: calcTotal(),
    empresa_id: form.empresa_id,
  });

  const saveMutation = useMutation({
    mutationFn: (data) => {
      const payload = montarPayload(data);
      return id
        ? base44.entities.Orcamento.update(id, payload)
        : base44.entities.Orcamento.create(payload);
    },
    onSuccess: () => {
      qc.invalidateQueries(['orcamentos']);
      toast.success(id ? 'Orçamento atualizado!' : 'Orçamento criado!');
      navigate('/app/orcamentos');
    },
  });

  const saveAndPrintMutation = useMutation({
    mutationFn: async (data) => {
      const payload = montarPayload(data);
      const saved = id
        ? await base44.entities.Orcamento.update(id, payload)
        : await base44.entities.Orcamento.create(payload);
      await gerarOrcamentoPDF({ ...payload, id: saved.id }, form.operador);
    },
    onSuccess: () => {
      qc.invalidateQueries(['orcamentos']);
      toast.success('Orçamento salvo!');
      navigate('/app/orcamentos');
    },
  });

  const set = (field) => (e) => setForm(f => ({ ...f, [field]: e.target.value }));

  // Canvas de assinatura
  function startDraw(e) {
    setDrawing(true);
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const rect = canvas.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    ctx.beginPath();
    ctx.moveTo(clientX - rect.left, clientY - rect.top);
  }

  function draw(e) {
    if (!drawing) return;
    e.preventDefault();
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const rect = canvas.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#000';
    ctx.lineCap = 'round';
    ctx.lineTo(clientX - rect.left, clientY - rect.top);
    ctx.stroke();
    setHasSignature(true);
  }

  function clearSignature() {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasSignature(false);
  }

  function getSignatureBase64() {
    if (!hasSignature) return null;
    return canvasRef.current?.toDataURL('image/png') || null;
  }

  function handleSave() {
    const assinatura = getSignatureBase64();
    saveMutation.mutate({ ...form, assinatura_cliente: assinatura });
  }

  function handleSaveAndPrint() {
    const assinatura = getSignatureBase64();
    saveAndPrintMutation.mutate({ ...form, assinatura_cliente: assinatura });
  }

  const isPending = saveMutation.isPending || saveAndPrintMutation.isPending;

  return (
    <div className="p-6 max-w-3xl mx-auto">
      <button onClick={() => navigate('/app/orcamentos')} className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground mb-5">
        <ArrowLeft className="w-4 h-4" /> Voltar
      </button>

      <h1 className="text-2xl font-bold text-foreground mb-6">
        {id ? 'Editar Orçamento' : 'Novo Orçamento'}
      </h1>

      <div className="space-y-6">

        {/* SEÇÃO 1 — Dados do Orçamento */}
        <div className="bg-card rounded-xl border border-border p-5 shadow-sm">
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-4">1. Dados do Orçamento</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label>Nº Orçamento</Label>
              <Input value={form.numero_orcamento || ''} readOnly className="mt-1 bg-muted/50 cursor-not-allowed" />
            </div>
            <div>
              <Label>Data</Label>
              <Input type="date" value={form.data} onChange={set('data')} className="mt-1" />
            </div>
            <div>
              <Label>Nº Ficha</Label>
              <Input value={form.ficha} onChange={set('ficha')} placeholder="001" className="mt-1" />
            </div>
            <div>
              <Label>Operador</Label>
              <Input value={form.operador} readOnly className="mt-1 bg-muted/50 cursor-not-allowed" />
            </div>
          </div>
        </div>

        {/* SEÇÃO 2 — Dados do Veículo */}
        <div className="bg-card rounded-xl border border-border p-5 shadow-sm">
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-4">2. Dados do Veículo</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label>Placa <span className="text-destructive">*</span></Label>
              <Input value={form.placa} onChange={set('placa')} placeholder="ABC-1234" className="mt-1 uppercase" />
            </div>
            <div>
              <Label>PGU / Registro</Label>
              <Input value={form.pgu_registro} onChange={set('pgu_registro')} placeholder="123456" className="mt-1" />
            </div>
            <div>
              <Label>Marca / Modelo</Label>
              <Input value={form.marca_modelo} onChange={set('marca_modelo')} placeholder="Honda Civic" className="mt-1" />
            </div>
            <div>
              <Label>Renavam</Label>
              <Input value={form.renavam} onChange={set('renavam')} placeholder="00123456789" className="mt-1" />
            </div>
            <div className="col-span-2">
              <Label>Chassis</Label>
              <Input value={form.chassis} onChange={set('chassis')} placeholder="9BWZZZ377VT004251" className="mt-1" />
            </div>
          </div>
        </div>

        {/* SEÇÃO 3 — Dados do Cliente */}
        <div className="bg-card rounded-xl border border-border p-5 shadow-sm">
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-4">3. Dados do Cliente</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="col-span-2">
              <Label>Nome <span className="text-destructive">*</span></Label>
              <Input value={form.nome_cliente} onChange={set('nome_cliente')} placeholder="João da Silva" className="mt-1" />
            </div>
            <div>
              <Label>Fone</Label>
              <Input value={form.fone} onChange={set('fone')} placeholder="(61) 99999-9999" className="mt-1" />
            </div>
            <div>
              <Label>Contato</Label>
              <Input value={form.contato} onChange={set('contato')} placeholder="Nome do responsável" className="mt-1" />
            </div>
            <div className="col-span-2">
              <Label>Endereço</Label>
              <Input value={form.endereco} onChange={set('endereco')} placeholder="Rua, número, bairro" className="mt-1" />
            </div>
            <div>
              <Label>Cidade</Label>
              <Input value={form.cidade} onChange={set('cidade')} placeholder="Brasília" className="mt-1" />
            </div>
          </div>
        </div>

        {/* SEÇÃO 4 — Itens */}
        <div className="bg-card rounded-xl border border-border p-5 shadow-sm">
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-4">4. Itens do Serviço</h2>
          <ItensServico itens={itens} onChange={setItens} />
        </div>

        {/* SEÇÃO 5 — Totais, Obs e Assinatura */}
        <div className="bg-card rounded-xl border border-border p-5 shadow-sm">
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-4">5. Totais e Observações</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
            <div>
              <Label>Desconto (R$)</Label>
              <Input type="number" value={form.desconto} onChange={set('desconto')} placeholder="0,00" className="mt-1" min="0" />
            </div>
            <div className="flex items-end pb-1">
              <div className="bg-primary/5 border border-primary/20 rounded-lg px-4 py-2 w-full">
                <p className="text-xs text-muted-foreground">Total</p>
                <p className="text-xl font-bold text-primary">
                  R$ {calcTotal().toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                </p>
              </div>
            </div>
            <div>
              <Label>Validade da proposta (dias)</Label>
              <Input type="number" min="1" value={form.validade_dias} onChange={set('validade_dias')} className="mt-1" />
            </div>
            <div className="col-span-2">
              <Label>Condições de pagamento</Label>
              <Textarea value={form.condicoes_pagamento} onChange={set('condicoes_pagamento')} className="mt-1 h-20 resize-none text-sm" placeholder="Ex: 50% na assinatura e 50% na entrega, via Pix ou cartão" />
            </div>
            <div className="col-span-2">
              <Label>Observações</Label>
              <Textarea value={form.observacoes} onChange={set('observacoes')} className="mt-1 h-24 resize-none text-sm" placeholder="Prazo, documentos necessários, etc." />
            </div>
          </div>

          {/* Assinatura */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <Label>Assinatura do Cliente</Label>
              {hasSignature && (
                <button onClick={clearSignature} className="text-xs text-muted-foreground hover:text-destructive">
                  Limpar
                </button>
              )}
            </div>
            <p className="text-xs text-muted-foreground mb-2">Assine com o dedo ou mouse na área abaixo (opcional).</p>
            <canvas
              ref={canvasRef}
              width={560}
              height={100}
              onMouseDown={startDraw}
              onMouseMove={draw}
              onMouseUp={() => setDrawing(false)}
              onMouseLeave={() => setDrawing(false)}
              onTouchStart={startDraw}
              onTouchMove={draw}
              onTouchEnd={() => setDrawing(false)}
              className="border border-dashed border-border rounded-lg w-full h-24 cursor-crosshair touch-none bg-white"
              style={{ touchAction: 'none' }}
            />
          </div>
        </div>

        {/* Botões */}
        <div className="flex gap-3">
          <Button variant="outline" onClick={() => navigate('/app/orcamentos')} className="flex-1" disabled={isPending}>
            Cancelar
          </Button>
          <Button onClick={handleSave} disabled={!form.placa || !form.nome_cliente || isPending} className="flex-1">
            {saveMutation.isPending ? 'Salvando...' : 'Salvar Orçamento'}
          </Button>
          <Button
            onClick={handleSaveAndPrint}
            disabled={!form.placa || !form.nome_cliente || isPending}
            variant="outline"
            className="flex-1 gap-2 border-primary text-primary hover:bg-primary/5"
          >
            <Printer className="w-4 h-4" />
            {saveAndPrintMutation.isPending ? 'Gerando...' : 'Salvar e Gerar PDF'}
          </Button>
        </div>
      </div>
    </div>
  );
}