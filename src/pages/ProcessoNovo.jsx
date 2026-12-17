import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import PageHeader from '@/components/shared/PageHeader';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ArrowLeft, Plus, X } from 'lucide-react';
import { toast } from 'sonner';
import { format } from 'date-fns';
import BuscaClienteAvancada from '@/components/processos/BuscaClienteAvancada';

export default function ProcessoNovo() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    cliente_id: '', veiculo_id: '', tipo_servico_id: '',
    prazo_estimado: '', valor_cobrado: '', desconto: '', observacoes: '',
  });
  const [servicosSelecionados, setServicosSelecionados] = useState([]);
  const [documentos, setDocumentos] = useState([]);

  const { data: clientes = [] } = useQuery({ queryKey: ['clientes'], queryFn: () => base44.entities.Cliente.list() });
  const { data: veiculos = [] } = useQuery({ queryKey: ['veiculos'], queryFn: () => base44.entities.Veiculo.list() });
  const { data: tiposServico = [] } = useQuery({ queryKey: ['tipos_servico'], queryFn: () => base44.entities.TipoServico.list() });

  const veiculosDoCliente = veiculos.filter(v => v.cliente_id === form.cliente_id);

  function recalcValor(ids) {
    const soma = ids.reduce((acc, sid) => {
      const ts = tiposServico.find(t => t.id === sid);
      return acc + (Number(ts?.preco_padrao) || 0);
    }, 0);
    setForm(f => ({ ...f, valor_cobrado: soma ? soma.toString() : '' }));
  }

  function handleTipoServico(id) {
    const novos = [...servicosSelecionados, id];
    setServicosSelecionados(novos);
    const ts = tiposServico.find(t => t.id === id);
    setForm(f => ({ ...f, tipo_servico_id: novos[0] }));
    if (ts?.documentos_necessarios?.length > 0) {
      const nomesExistentes = documentos.map(d => d.nome);
      const novosDocs = ts.documentos_necessarios.filter(n => !nomesExistentes.includes(n)).map(nome => ({ nome, recebido: false }));
      setDocumentos([...documentos, ...novosDocs]);
    }
    recalcValor(novos);
  }

  function removerServico(index) {
    const id = servicosSelecionados[index];
    const novos = servicosSelecionados.filter((_, i) => i !== index);
    setServicosSelecionados(novos);
    setForm(f => ({ ...f, tipo_servico_id: novos[0] || '' }));
    if (novos.length === 0) {
      const ts = tiposServico.find(t => t.id === id);
      if (ts?.documentos_necessarios?.length > 0) {
        setDocumentos(documentos.filter(d => !ts.documentos_necessarios.includes(d.nome)));
      }
    }
    recalcValor(novos);
  }

  const createMutation = useMutation({
    mutationFn: async (data) => {
      const numero = `P${Date.now().toString().slice(-6)}`;
      const valorBruto = parseFloat(data.valor_cobrado) || 0;
      const desconto = Math.min(parseFloat(data.desconto) || 0, valorBruto);
      const valorFinal = Math.max(0, valorBruto - desconto);
      const criacao = await base44.functions.invoke('salvarRegistro', {
        entidade: 'Processo',
        operacao: 'create',
        dados: {
          ...data,
          numero,
          tipo_servico_id: servicosSelecionados[0] || data.tipo_servico_id,
          tipo_servico_ids: servicosSelecionados,
          status: 'aguardando_docs',
          valor_cobrado: valorFinal || undefined,
          desconto: desconto || 0,
          documentos,
          historico: [{ data: new Date().toISOString(), status_anterior: null, status_novo: 'aguardando_docs', observacao: 'Processo criado', usuario: 'Sistema' }],
        },
      });
      const processo = criacao.data.registro;
      // Criar cobrança automática
      if (valorFinal > 0) {
        await base44.functions.invoke('salvarRegistro', {
          entidade: 'Cobranca',
          operacao: 'create',
          dados: {
            processo_id: processo.id,
            cliente_id: data.cliente_id,
            descricao: `Processo #${numero}`,
            valor: valorFinal,
            status: 'pendente',
          },
        });
      }
      return processo;
    },
    onSuccess: (processo) => {
      toast.success('Processo aberto com sucesso!');
      navigate(`/app/processos/${processo.id}`);
    },
  });

  return (
    <div className="p-6 max-w-2xl mx-auto">
      <div className="mb-6">
        <button onClick={() => navigate(-1)} className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground mb-4">
          <ArrowLeft className="w-4 h-4" /> Voltar
        </button>
        <PageHeader title="Novo Processo" subtitle="Preencha os dados para abrir um novo processo" />
      </div>

      <div className="bg-card rounded-xl border border-border p-6 shadow-sm space-y-5">
        <div>
          <Label>Cliente *</Label>
          <div className="mt-1">
            <BuscaClienteAvancada
              clientes={clientes}
              value={form.cliente_id}
              onChange={(v) => setForm(f => ({ ...f, cliente_id: v, veiculo_id: '' }))}
              error={!form.cliente_id}
            />
          </div>
        </div>

        {form.cliente_id && (
          <div>
            <Label>Veículo</Label>
            <Select value={form.veiculo_id} onValueChange={v => setForm(f => ({ ...f, veiculo_id: v }))}>
              <SelectTrigger className="mt-1"><SelectValue placeholder="Selecione o veículo (opcional)" /></SelectTrigger>
              <SelectContent>
                {veiculosDoCliente.map(v => (
                  <SelectItem key={v.id} value={v.id}>{v.placa} — {v.marca} {v.modelo}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        <div>
          <Label>Tipo de Serviço *</Label>
          {servicosSelecionados.length > 0 && (
            <div className="flex flex-wrap gap-2 mb-2">
              {servicosSelecionados.map((id, idx) => {
                const ts = tiposServico.find(t => t.id === id);
                return (
                  <span key={`${id}-${idx}`} className="inline-flex items-center gap-1.5 bg-primary/10 text-primary text-xs font-medium px-2.5 py-1 rounded-md">
                    {ts?.nome || id}
                    <button onClick={() => removerServico(idx)} className="hover:text-destructive"><X className="w-3 h-3" /></button>
                  </span>
                );
              })}
            </div>
          )}
          <Select value="" onValueChange={handleTipoServico}>
            <SelectTrigger className="mt-1"><SelectValue placeholder={servicosSelecionados.length > 0 ? 'Adicionar mais serviço...' : 'Selecione o serviço'} /></SelectTrigger>
            <SelectContent>
              {tiposServico.map(t => <SelectItem key={t.id} value={t.id}>{t.nome}</SelectItem>)}
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground mt-1">Você pode adicionar múltiplos serviços ao mesmo processo, inclusive o mesmo serviço mais de uma vez.</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <Label>Valor (R$)</Label>
            <Input type="number" value={form.valor_cobrado} onChange={e => setForm(f => ({ ...f, valor_cobrado: e.target.value }))} placeholder="0,00" className="mt-1" />
          </div>
          <div>
            <Label>Desconto (R$)</Label>
            <Input type="number" min="0" value={form.desconto} onChange={e => setForm(f => ({ ...f, desconto: e.target.value }))} placeholder="0,00" className="mt-1" />
          </div>
          <div>
            <Label>Prazo Estimado</Label>
            <Input type="date" value={form.prazo_estimado} onChange={e => setForm(f => ({ ...f, prazo_estimado: e.target.value }))} className="mt-1" />
          </div>
        </div>
        {Number(form.desconto) > 0 && (
          <p className="-mt-2 text-sm text-muted-foreground">
            Total a cobrar:{' '}
            <span className="font-semibold text-foreground">
              R$ {Math.max(0, (Number(form.valor_cobrado) || 0) - (Number(form.desconto) || 0)).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
            </span>
          </p>
        )}

        <div>
          <Label>Observações</Label>
          <Textarea value={form.observacoes} onChange={e => setForm(f => ({ ...f, observacoes: e.target.value }))} className="mt-1 h-24 resize-none" placeholder="Informações adicionais sobre o processo..." />
        </div>

        {/* Documentos */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <Label>Checklist de Documentos</Label>
            <button
              onClick={() => setDocumentos(d => [...d, { nome: '', recebido: false }])}
              className="text-xs text-primary hover:underline flex items-center gap-1"
            >
              <Plus className="w-3 h-3" /> Adicionar
            </button>
          </div>
          {documentos.length === 0 && (
            <p className="text-xs text-muted-foreground">Nenhum documento. Selecione um tipo de serviço para preenchimento automático.</p>
          )}
          <div className="space-y-2">
            {documentos.map((doc, i) => (
              <div key={i} className="flex items-center gap-2">
                <Input
                  value={doc.nome}
                  onChange={e => {
                    const novo = [...documentos];
                    novo[i] = { ...doc, nome: e.target.value };
                    setDocumentos(novo);
                  }}
                  placeholder="Nome do documento"
                  className="flex-1 h-8 text-sm"
                />
                <button onClick={() => setDocumentos(documentos.filter((_, idx) => idx !== i))} className="text-muted-foreground hover:text-destructive">
                  <X className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="flex gap-3 pt-2">
          <Button variant="outline" onClick={() => navigate(-1)} className="flex-1">Cancelar</Button>
          <Button
            onClick={() => createMutation.mutate(form)}
            disabled={!form.cliente_id || servicosSelecionados.length === 0 || createMutation.isPending}
            className="flex-1"
          >
            {createMutation.isPending ? 'Criando...' : 'Abrir Processo'}
          </Button>
        </div>
      </div>
    </div>
  );
}