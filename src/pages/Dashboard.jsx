import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { estaVencida } from '@/utils/cobrancas';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/lib/AuthContext';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import StatusBadge from '@/components/shared/StatusBadge';
import DashboardKpi from '@/components/dashboard/DashboardKpi';
import DashboardCharts from '@/components/dashboard/DashboardCharts';
import DashboardAlerts from '@/components/dashboard/DashboardAlerts';
import GlobalSearch from '@/components/dashboard/GlobalSearch';
import EmptyState from '@/components/shared/EmptyState';
import {
  FileText, Users, CreditCard, TrendingUp, Clock, CheckCircle, Plus,
  AlertTriangle, DollarSign, FolderOpen, PenLine, ArrowRight, UserPlus, Sparkles
} from 'lucide-react';
import { format, parseISO, isAfter, subDays, addDays, differenceInDays, startOfMonth, endOfMonth } from 'date-fns';
import { ptBR } from 'date-fns/locale';

export default function Dashboard() {
  const { user } = useAuth();

  const processosQ = useQuery({ queryKey: ['processos'], queryFn: () => base44.entities.Processo.list('-created_date', 500) });
  const clientesQ = useQuery({ queryKey: ['clientes'], queryFn: () => base44.entities.Cliente.list() });
  const cobrancasQ = useQuery({ queryKey: ['cobrancas'], queryFn: () => base44.entities.Cobranca.list('-created_date', 500) });
  const documentosQ = useQuery({ queryKey: ['documentos_dash'], queryFn: () => base44.entities.Documento.list('-created_date', 500) });
  const assinaturasQ = useQuery({ queryKey: ['assinaturas_dash'], queryFn: () => base44.entities.AssinaturaDocumento.list('-created_date', 500) });
  const tiposQ = useQuery({ queryKey: ['tipos_servico_dash'], queryFn: () => base44.entities.TipoServico.list() });

  const processos = processosQ.data || [];
  const clientes = clientesQ.data || [];
  const cobrancas = cobrancasQ.data || [];
  const documentos = documentosQ.data || [];
  const assinaturasDash = assinaturasQ.data || [];
  const tiposServico = tiposQ.data || [];

  const dadosCarregando = processosQ.isLoading || clientesQ.isLoading || cobrancasQ.isLoading || documentosQ.isLoading || assinaturasQ.isLoading || tiposQ.isLoading;

  const hoje = new Date();
  const inicioMes = startOfMonth(hoje);
  const fimMes = endOfMonth(hoje);
  const hojeStr = format(hoje, 'yyyy-MM-dd');
  const inicioMesStr = format(inicioMes, 'yyyy-MM-dd');
  const fimMesStr = format(fimMes, 'yyyy-MM-dd');

  const hora = hoje.getHours();
  const saudacao = hora < 12 ? 'Bom dia' : hora < 18 ? 'Boa tarde' : 'Boa noite';
  const nomeUsuario = user?.full_name?.split(' ')[0] || 'Despachante';

  // ── KPIs ──
  const kpis = useMemo(() => {
    const ativos = processos.filter(p => !['finalizado', 'cancelado'].includes(p.status)).length;
    const finalizados = processos.filter(p => p.status === 'finalizado').length;
    const clientesAtivos = clientes.filter(c => c.ativo !== false).length;
    const recebidoMes = cobrancas
      .filter(c => c.status === 'pago' && c.data_pagamento >= inicioMesStr && c.data_pagamento <= fimMesStr)
      .reduce((acc, c) => acc + (c.valor || 0), 0);

    const pendencias = processos.filter(p => p.status === 'aguardando_docs' || p.status === 'aguardando_taxas').length;
    const docsPendentes = documentos.filter(d => d.status === 'pendente' || !d.status).length;
    const assinaturasPendentes = assinaturasDash.filter(a => a.status === 'pendente' || a.status === 'visualizado').length;
    const cobrancasVencidas = cobrancas.filter(c => estaVencida(c)).length;

    return { ativos, finalizados, clientesAtivos, recebidoMes, pendencias, docsPendentes, assinaturasPendentes, cobrancasVencidas };
  }, [processos, clientes, cobrancas, documentos, assinaturasDash, inicioMesStr, fimMesStr]);

  // ── Alertas ──
  const alertas = useMemo(() => {
    const vencendo = processos.filter(p => {
      if (!p.prazo_estimado || ['finalizado', 'cancelado'].includes(p.status)) return false;
      const prazo = parseISO(p.prazo_estimado);
      return isAfter(addDays(hoje, 7), prazo) && isAfter(prazo, hoje);
    }).length;
    const docsRejeitados = documentos.filter(d => d.status === 'rejeitado').length;
    return { vencendo, docsRejeitados };
  }, [processos, documentos, hoje]);

  function getClienteNome(id) {
    return clientes.find(c => c.id === id)?.nome || '—';
  }

  if (dadosCarregando) {
    return (
      <div className="p-4 sm:p-6 max-w-7xl mx-auto">
        <div className="h-8 w-64 bg-muted animate-pulse rounded-lg mb-6" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-4">
          {[...Array(4)].map((_, i) => <div key={i} className="h-24 bg-muted animate-pulse rounded-xl" />)}
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-6">
          {[...Array(4)].map((_, i) => <div key={i} className="h-24 bg-muted animate-pulse rounded-xl" />)}
        </div>
        <div className="h-64 bg-muted animate-pulse rounded-xl" />
      </div>
    );
  }

  const primeiroAcesso = processos.length === 0 && clientes.length === 0 && cobrancas.length === 0;

  if (primeiroAcesso) {
    return (
      <div className="p-4 sm:p-6 max-w-7xl mx-auto animate-fade-in">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
          <div>
            <p className="text-xs text-muted-foreground uppercase tracking-wide font-medium">
              {format(hoje, "EEEE, d 'de' MMMM 'de' yyyy", { locale: ptBR })}
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold text-foreground mt-1">{saudacao}, {nomeUsuario}</h1>
            <p className="text-sm text-muted-foreground mt-1">Bem-vindo ao DespachanteWebrex!</p>
          </div>
        </div>

        <div className="bg-card rounded-xl border border-border p-8 shadow-premium text-center max-w-2xl mx-auto">
          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-primary/10 flex items-center justify-center">
            <Sparkles className="w-8 h-8 text-primary" />
          </div>
          <h2 className="text-xl font-bold text-foreground mb-2">Vamos começar!</h2>
          <p className="text-sm text-muted-foreground mb-6 max-w-md mx-auto">
            Seu painel está pronto. Comece cadastrando seu primeiro cliente e depois crie um processo para ele.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Link to="/app/clientes">
              <Button variant="outline" className="gap-2 w-full sm:w-auto"><UserPlus className="w-4 h-4" /> Cadastrar Cliente</Button>
            </Link>
            <Link to="/app/processos/novo">
              <Button className="gap-2 w-full sm:w-auto"><Plus className="w-4 h-4" /> Criar Primeiro Processo</Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto animate-fade-in">
      {/* ── BUSCA GLOBAL ── */}
      <div className="mb-5">
        <GlobalSearch />
      </div>

      {/* ── HEADER ── */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
        <div>
          <p className="text-xs text-muted-foreground uppercase tracking-wide font-medium">
            {format(hoje, "EEEE, d 'de' MMMM 'de' yyyy", { locale: ptBR })}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-foreground mt-1">{saudacao}, {nomeUsuario}</h1>
          <p className="text-sm text-muted-foreground mt-1">Resumo operacional do escritório</p>
        </div>
        <div className="flex gap-2">
          <Link to="/app/clientes">
            <Button variant="outline" className="gap-2"><UserPlus className="w-4 h-4" /> Novo Cliente</Button>
          </Link>
          <Link to="/app/processos/novo">
            <Button className="gap-2 shadow-md shadow-primary/20"><Plus className="w-4 h-4" /> Novo Processo</Button>
          </Link>
        </div>
      </div>

      {/* ── KPIs LINHA 1 ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-4">
        <DashboardKpi icon={FileText} label="Processos Ativos" value={kpis.ativos} color="primary" to="/app/processos" />
        <DashboardKpi icon={CheckCircle} label="Finalizados" value={kpis.finalizados} color="success" to="/app/processos" />
        <DashboardKpi icon={Users} label="Clientes Ativos" value={kpis.clientesAtivos} color="highlight" to="/app/clientes" />
        <DashboardKpi
          icon={DollarSign}
          label="Receita do Mês"
          value={`R$ ${kpis.recebidoMes.toLocaleString('pt-BR', { minimumFractionDigits: 0 })}`}
          color="success"
          to="/app/financeiro"
        />
      </div>

      {/* ── KPIs LINHA 2 ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-6">
        <DashboardKpi icon={Clock} label="Pendências" value={kpis.pendencias} sub="Aguardando docs/taxas" color="warning" to="/app/processos" />
        <DashboardKpi icon={FolderOpen} label="Docs Pendentes" value={kpis.docsPendentes} color="warning" to="/app/documentos" />
        <DashboardKpi icon={PenLine} label="Assinaturas Pendentes" value={kpis.assinaturasPendentes} color="purple" to="/app/documentos" />
        <DashboardKpi icon={CreditCard} label="Cobranças Vencidas" value={kpis.cobrancasVencidas} color="danger" to="/app/financeiro" />
      </div>

      {/* ── GRÁFICOS ── */}
      <div className="mb-6">
        <DashboardCharts
          processos={processos}
          cobrancas={cobrancas}
          clientes={clientes}
          tiposServico={tiposServico}
        />
      </div>

      {/* ── CENTRAL DE ALERTAS ── */}
      <div className="mb-6">
        <DashboardAlerts
          vencendo={alertas.vencendo}
          docsRejeitados={alertas.docsRejeitados}
          assinaturasPendentes={kpis.assinaturasPendentes}
          cobrancasVencidas={kpis.cobrancasVencidas}
        />
      </div>

      {/* ── PROCESSOS RECENTES ── */}
      <Card className="shadow-premium overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
              <FileText className="w-4 h-4 text-primary" />
            </div>
            <h3 className="text-sm font-semibold text-foreground">Processos Recentes</h3>
          </div>
          <Link to="/app/processos">
            <Button variant="ghost" size="sm" className="text-primary text-xs gap-1">
              Ver todos <ArrowRight className="w-3 h-3" />
            </Button>
          </Link>
        </div>
        <div className="divide-y divide-border">
          {processos.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-sm text-muted-foreground mb-2">Nenhum processo cadastrado ainda.</p>
              <Link to="/app/processos/novo" className="text-sm text-primary hover:underline font-medium">
                Criar primeiro processo
              </Link>
            </div>
          ) : (
            processos.slice(0, 6).map(p => (
              <Link key={p.id} to={`/app/processos/${p.id}`} className="flex items-center gap-4 px-5 py-3 hover:bg-muted/40 transition-colors">
                <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                  <FileText className="w-4 h-4 text-primary" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-foreground truncate">
                    #{p.numero || (p.id || '').slice(-6).toUpperCase()}
                  </p>
                  <p className="text-xs text-muted-foreground flex items-center gap-1 truncate">
                    <Users className="w-3 h-3 flex-shrink-0" />
                    {getClienteNome(p.cliente_id)}
                    {p.prazo_estimado && (
                      <span className="ml-2 flex items-center gap-1 flex-shrink-0">
                        <Clock className="w-3 h-3" />
                        {format(parseISO(p.prazo_estimado), 'dd/MM/yyyy')}
                      </span>
                    )}
                  </p>
                </div>
                <StatusBadge status={p.status} />
              </Link>
            ))
          )}
        </div>
      </Card>
    </div>
  );
}