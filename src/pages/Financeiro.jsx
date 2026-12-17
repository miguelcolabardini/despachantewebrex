import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { estaVencida } from '@/utils/cobrancas';
import PageHeader from '@/components/shared/PageHeader';
import StatusBadge from '@/components/shared/StatusBadge';
import KpiCard from '@/components/shared/KpiCard';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { CreditCard, TrendingUp, AlertCircle, CheckCircle, Search, Download, Sheet, Upload } from 'lucide-react';
import EmptyState from '@/components/shared/EmptyState';
import ImportDialog from '@/components/shared/ImportDialog';
import ClearAllButton from '@/components/shared/ClearAllButton';
import PagamentoDialog from '@/components/financeiro/PagamentoDialog';
import UltimaAlteracao from '@/components/shared/UltimaAlteracao';

import { exportarFinanceiro, pdfFinanceiro } from '@/utils/exportacoes';


import { format, parseISO, startOfMonth, endOfMonth } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { toast } from 'sonner';

export default function Financeiro() {
  const [importOpen, setImportOpen] = useState(false);
  const [pagamento, setPagamento] = useState(null);
  const qc = useQueryClient();
  const [statusFilter, setStatusFilter] = useState('todos');
  const [search, setSearch] = useState('');
  const hoje = new Date();

  const { data: cobrancas = [], isLoading } = useQuery({
    queryKey: ['cobrancas'],
    queryFn: () => base44.entities.Cobranca.list('-created_date', 500),
  });

  const { data: clientes = [] } = useQuery({
    queryKey: ['clientes'],
    queryFn: () => base44.entities.Cliente.list(),
  });

  const { data: processos = [] } = useQuery({
    queryKey: ['processos_financeiro'],
    queryFn: () => base44.entities.Processo.list('-created_date', 500),
  });

  const { data: tiposServico = [] } = useQuery({
    queryKey: ['tipos_servico_financeiro'],
    queryFn: () => base44.entities.TipoServico.list(),
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }) => {
      const res = await base44.functions.invoke('salvarRegistro', { entidade: 'Cobranca', operacao: 'update', id, dados: data });
      return res.data.registro;
    },
    onSuccess: () => { qc.invalidateQueries(['cobrancas']); setPagamento(null); toast.success('Cobrança atualizada!'); },
    onError: (error) => { toast.error(error?.response?.data?.error || error?.data?.error || 'Erro ao atualizar cobrança.'); },
  });

  const clienteMap = Object.fromEntries(clientes.map(c => [c.id, c.nome]));
  const processoMap = Object.fromEntries(processos.map(p => [p.id, p]));
  const taxaMap = Object.fromEntries(tiposServico.map(t => [t.id, t.taxa_operacional || 0]));

  const pagoDe = (c) => c.valor_pago ?? (c.status === 'pago' ? (c.valor || 0) : 0);
  const emAberto = (c) => Math.max(0, Math.round(((c.valor || 0) - pagoDe(c)) * 100) / 100);

  const totalLucroLiquido = cobrancas
    .filter(c => c.status === 'pago')
    .reduce((acc, c) => {
      const proc = processoMap[c.processo_id];
      const taxa = proc ? (taxaMap[proc.tipo_servico_id] || 0) : 0;
      return acc + (c.valor || 0) - taxa;
    }, 0);

  const mesAtual = format(hoje, 'yyyy-MM');
  const receitaMes = cobrancas
    .filter(c => c.data_pagamento?.startsWith(mesAtual))
    .reduce((acc, c) => acc + pagoDe(c), 0);

  const totalPendente = cobrancas.filter(c => c.status === 'pendente').reduce((acc, c) => acc + emAberto(c), 0);
  const totalVencido = cobrancas.filter(c => estaVencida(c)).reduce((acc, c) => acc + emAberto(c), 0);
  const totalPago = cobrancas.reduce((acc, c) => acc + pagoDe(c), 0);

  const filtered = cobrancas.filter(c => {
    const matchStatus = statusFilter === 'todos' || c.status === statusFilter;
    const matchSearch = !search ||
      clienteMap[c.cliente_id]?.toLowerCase().includes(search.toLowerCase()) ||
      c.descricao?.toLowerCase().includes(search.toLowerCase());
    return matchStatus && matchSearch;
  });

  function marcarPago(c) {
    updateMutation.mutate({ id: c.id, data: { status: 'pago', valor_pago: c.valor, data_pagamento: format(hoje, 'yyyy-MM-dd') } });
  }

  function registrarPagamento(c, valorPago, dataPagamento) {
    const total = Math.round(((c.valor_pago || 0) + valorPago) * 100) / 100;
    const quitada = total >= (c.valor || 0);
    updateMutation.mutate({
      id: c.id,
      data: {
        valor_pago: total,
        data_pagamento: dataPagamento,
        status: quitada ? 'pago' : c.status,
      },
    });
  }

  function cancelar(c) {
    updateMutation.mutate({ id: c.id, data: { status: 'cancelado' } });
  }

  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto w-full min-w-0">
      <PageHeader title="Financeiro" subtitle="Gestão de cobranças e receitas" />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <KpiCard title="Receita do Mês" value={`R$ ${receitaMes.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`} icon={TrendingUp} color="green" />
        <KpiCard title="Total Recebido" value={`R$ ${totalPago.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`} icon={CheckCircle} color="blue" />
        <KpiCard title="Em Aberto" value={`R$ ${totalPendente.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`} icon={CreditCard} color="orange" />
        <KpiCard title="Vencido" value={`R$ ${totalVencido.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`} icon={AlertCircle} color="red" />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-8">
        <KpiCard title="Lucro Líquido (Recebido)" value={`R$ ${totalLucroLiquido.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`} icon={TrendingUp} color="green" />
      </div>

      <div className="flex gap-3 mb-5 flex-wrap items-center justify-between">
        <div className="flex gap-2">
          <Button size="sm" variant="outline" className="gap-2 h-8 text-xs" onClick={() => setImportOpen(true)}>
            <Upload className="w-3.5 h-3.5" /> Importar
          </Button>
          <Button size="sm" variant="outline" className="gap-2 h-8 text-xs" onClick={() => exportarFinanceiro(filtered, clienteMap, processoMap, taxaMap)}>
            <Sheet className="w-3.5 h-3.5" /> Exportar Excel
          </Button>
          <Button size="sm" variant="outline" className="gap-2 h-8 text-xs" onClick={() => pdfFinanceiro(filtered, clienteMap, processoMap, taxaMap)}>
            <Download className="w-3.5 h-3.5" /> Exportar PDF
          </Button>
          <ClearAllButton entityName="Cobranca" onCleared={() => qc.invalidateQueries(['cobrancas'])} />
        </div>
      </div>
      <div className="flex gap-3 mb-5 flex-wrap">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input placeholder="Buscar por cliente ou descrição..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-44">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Todos</SelectItem>
            <SelectItem value="pendente">Pendentes</SelectItem>
            <SelectItem value="pago">Pagos</SelectItem>
            <SelectItem value="vencido">Vencidos</SelectItem>
            <SelectItem value="cancelado">Cancelados</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {isLoading ? (
        <div className="space-y-3">{[...Array(5)].map((_, i) => <div key={i} className="h-16 bg-muted animate-pulse rounded-xl" />)}</div>
      ) : filtered.length === 0 ? (
        <div className="bg-card rounded-xl border border-border shadow-sm">
          {search || statusFilter !== 'todos' ? (
            <EmptyState
              icon={Search}
              title="Nenhuma cobrança encontrada"
              description="Tente ajustar a busca ou o filtro de status para encontrar o que procura."
            />
          ) : (
            <EmptyState
              icon={CreditCard}
              title="Nenhuma cobrança cadastrada"
              description="As cobranças são criadas a partir dos processos. Crie um processo e adicione uma cobrança para acompanhar aqui."
            />
          )}
        </div>
      ) : (
        <div className="bg-card rounded-xl border border-border shadow-sm divide-y divide-border">
          {filtered.map(c => {
            const pago = pagoDe(c);
            const falta = emAberto(c);
            const parcial = pago > 0 && falta > 0;
            return (
            <div key={c.id} className="flex items-center gap-4 px-5 py-4 flex-wrap">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="text-sm font-semibold text-foreground">{c.descricao || 'Cobrança'}</p>
                  <StatusBadge status={c.status} />
                  {estaVencida(c) && c.status !== 'vencido' && (
                    <span className="text-[10px] font-semibold text-red-700 bg-red-50 border border-red-200 px-1.5 py-0.5 rounded-full">
                      Em atraso
                    </span>
                  )}
                  {parcial && (
                    <span className="text-[10px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded-full">
                      Pago parcial
                    </span>
                  )}
                </div>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {clienteMap[c.cliente_id] || '—'}
                  {c.vencimento && ` • Venc: ${format(parseISO(c.vencimento), 'dd/MM/yyyy')}`}
                  {c.data_pagamento && ` • Pago em: ${format(parseISO(c.data_pagamento), 'dd/MM/yyyy')}`}
                </p>
                {pago > 0 && (
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Pago: R$ {pago.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                    {falta > 0 && ` • Falta: R$ ${falta.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`}
                  </p>
                )}
                <UltimaAlteracao registro={c} className="mt-1" />
              </div>
              <p className="text-base font-bold text-foreground flex-shrink-0">
                R$ {c.valor?.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
              </p>
              <div className="flex items-center gap-1 flex-shrink-0">
                {c.status === 'pendente' && (
                  <>
                    <Button size="sm" variant="outline" className="text-green-600 border-green-200 hover:bg-green-50 h-8 text-xs" onClick={() => marcarPago(c)}>
                      Pago
                    </Button>
                    <Button size="sm" variant="outline" className="h-8 text-xs" onClick={() => setPagamento(c)}>
                      Parcial
                    </Button>
                    <Button size="sm" variant="ghost" className="text-muted-foreground h-8 text-xs" onClick={() => cancelar(c)}>
                      Cancelar
                    </Button>
                  </>
                )}
                {c.status === 'vencido' && (
                  <Button size="sm" variant="outline" className="h-8 text-xs" onClick={() => setPagamento(c)}>
                    Pagamento
                  </Button>
                )}
              </div>
            </div>
            );
          })}
        </div>
      )}

      {pagamento && (
        <PagamentoDialog
          cobranca={pagamento}
          saving={updateMutation.isPending}
          onClose={() => setPagamento(null)}
          onConfirm={(valorPago, dataPagamento) => registrarPagamento(pagamento, valorPago, dataPagamento)}
        />
      )}

      <ImportDialog
        open={importOpen}
        onOpenChange={setImportOpen}
        entidade="Cobranca"
        onSuccess={() => qc.invalidateQueries({ queryKey: ['cobrancas'] })}
      />
    </div>
  );
}