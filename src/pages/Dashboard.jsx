import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/lib/AuthContext';
import { Button } from '@/components/ui/button';
import StatusBadge from '@/components/shared/StatusBadge';
import { ResumoItem, MiniKpi, CardSection, AlertRow, EmptyState } from '@/components/dashboard/DashboardCards';
import {
  FileText, Users, CreditCard, TrendingUp, Clock, CheckCircle, Plus,
  Bell, MessageSquare, Send, AlertTriangle, DollarSign, Target,
  Sparkles, ArrowRight, UserCheck, Calendar, Zap, TrendingDown,
  UserPlus
} from 'lucide-react';
import { format, parseISO, isAfter, subDays, addDays, differenceInDays, startOfMonth, endOfMonth } from 'date-fns';
import { ptBR } from 'date-fns/locale';

export default function Dashboard() {
  const { user } = useAuth();

  const { data: processos = [] } = useQuery({
    queryKey: ['processos'],
    queryFn: () => base44.entities.Processo.list('-created_date', 500),
  });

  const { data: clientes = [] } = useQuery({
    queryKey: ['clientes'],
    queryFn: () => base44.entities.Cliente.list(),
  });

  const { data: cobrancas = [] } = useQuery({
    queryKey: ['cobrancas'],
    queryFn: () => base44.entities.Cobranca.list('-created_date', 500),
  });

  const { data: notificacoes = [] } = useQuery({
    queryKey: ['historico_notificacoes'],
    queryFn: () => base44.entities.HistoricoNotificacao.list('-created_date', 500),
  });

  const { data: leads = [] } = useQuery({
    queryKey: ['leads'],
    queryFn: () => base44.entities.Lead.list('-created_date', 500),
  });

  const hoje = new Date();
  const inicioMes = startOfMonth(hoje);
  const fimMes = endOfMonth(hoje);
  const hojeStr = format(hoje, 'yyyy-MM-dd');
  const inicioMesStr = format(inicioMes, 'yyyy-MM-dd');
  const fimMesStr = format(fimMes, 'yyyy-MM-dd');
  const semanaPassada = format(subDays(hoje, 7), 'yyyy-MM-dd');

  // ── Resumo do Dia ──
  const resumo = useMemo(() => {
    const emAndamento = processos.filter(p => p.status === 'em_andamento').length;
    const aguardandoDocs = processos.filter(p => p.status === 'aguardando_docs').length;
    const aguardandoTaxas = processos.filter(p => p.status === 'aguardando_taxas').length;
    const finalizadosSemana = processos.filter(p => {
      if (p.status !== 'finalizado') return false;
      const updated = p.updated_date || p.created_date;
      return updated >= semanaPassada;
    }).length;
    const pendentes = notificacoes.filter(n => n.status_envio === 'pendente').length;
    return { emAndamento, aguardandoDocs, aguardandoTaxas, finalizadosSemana, pendentes };
  }, [processos, notificacoes, semanaPassada]);

  // ── Prioridades do Dia ──
  const prioridades = useMemo(() => {
    const seteDiasAtras = subDays(hoje, 7);
    const processosParados = processos.filter(p => {
      if (['finalizado', 'cancelado'].includes(p.status)) return false;
      const updated = p.updated_date || p.created_date;
      return updated < format(seteDiasAtras, "yyyy-MM-dd'T'HH:mm:ss");
    });

    const processosVencendo = processos.filter(p => {
      if (!p.prazo_estimado || ['finalizado', 'cancelado'].includes(p.status)) return false;
      const prazo = parseISO(p.prazo_estimado);
      return isAfter(addDays(hoje, 7), prazo) && isAfter(prazo, hoje);
    });

    const processosVencidos = processos.filter(p => {
      if (!p.prazo_estimado || ['finalizado', 'cancelado'].includes(p.status)) return false;
      return isAfter(hoje, parseISO(p.prazo_estimado));
    });

    const cobrancasPendentes = cobrancas.filter(c => c.status === 'pendente' || c.status === 'vencido');

    return { parados: processosParados, vencendo: processosVencendo, vencidos: processosVencidos, cobrancasPendentes };
  }, [processos, cobrancas, hoje]);

  // ── Financeiro Inteligente ──
  const financeiro = useMemo(() => {
    const recebidoMes = cobrancas
      .filter(c => c.status === 'pago' && c.data_pagamento >= inicioMesStr && c.data_pagamento <= fimMesStr)
      .reduce((acc, c) => acc + (c.valor || 0), 0);

    const pendente = cobrancas
      .filter(c => c.status === 'pendente' || c.status === 'vencido')
      .reduce((acc, c) => acc + (c.valor || 0), 0);

    const inadimplentesIds = new Set(
      cobrancas.filter(c => c.status === 'vencido').map(c => c.cliente_id).filter(Boolean)
    );

    const ate30dias = format(addDays(hoje, 30), 'yyyy-MM-dd');
    const previsao = cobrancas
      .filter(c => c.status === 'pendente' && c.vencimento && c.vencimento <= ate30dias)
      .reduce((acc, c) => acc + (c.valor || 0), 0);

    return { recebidoMes, pendente, inadimplentes: inadimplentesIds.size, previsao };
  }, [cobrancas, inicioMesStr, fimMesStr, hoje]);

  // ── Comunicação ──
  const comunicacao = useMemo(() => {
    const enviadasHoje = notificacoes.filter(n => {
      const data = n.data_envio || n.created_date;
      return data && data.startsWith(hojeStr);
    }).length;

    const pendentes = notificacoes.filter(n => n.status_envio === 'pendente').length;

    const contagem = {};
    notificacoes.forEach(n => {
      if (n.cliente_id) contagem[n.cliente_id] = (contagem[n.cliente_id] || 0) + 1;
    });
    const topClientes = Object.entries(contagem)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([id, count]) => ({ nome: clientes.find(c => c.id === id)?.nome || '—', count }));

    const ultima = [...notificacoes].sort((a, b) =>
      (b.data_envio || b.created_date || '').localeCompare(a.data_envio || a.created_date || '')
    )[0];

    return { enviadasHoje, pendentes, topClientes, ultima, total: notificacoes.length };
  }, [notificacoes, hojeStr, clientes]);

  // ── Desempenho ──
  const desempenho = useMemo(() => {
    const ativos = processos.filter(p => !['finalizado', 'cancelado'].includes(p.status)).length;
    const concluidosMes = processos.filter(p => {
      if (p.status !== 'finalizado') return false;
      const updated = p.updated_date || p.created_date;
      return updated >= inicioMesStr && updated <= fimMesStr;
    }).length;

    const totalMes = processos.filter(p => {
      const created = p.created_date;
      return created >= inicioMesStr && created <= fimMesStr;
    }).length;

    const taxaConclusao = totalMes > 0 ? Math.round((concluidosMes / totalMes) * 100) : 0;

    const finalizados = processos.filter(p => p.status === 'finalizado' && p.historico?.length);
    let tempoMedio = 0;
    if (finalizados.length > 0) {
      let totalDias = 0;
      finalizados.forEach(p => {
        const inicio = p.created_date ? parseISO(p.created_date) : null;
        const fimEntry = [...(p.historico || [])].reverse().find(h => h.status_novo === 'finalizado');
        const fim = fimEntry?.data ? parseISO(fimEntry.data) : (p.updated_date ? parseISO(p.updated_date) : null);
        if (inicio && fim) totalDias += differenceInDays(fim, inicio);
      });
      tempoMedio = Math.round(totalDias / finalizados.length);
    }

    return { ativos, concluidosMes, taxaConclusao, tempoMedio };
  }, [processos, inicioMesStr, fimMesStr]);

  // ── Leads Comercial ──
  const leadsStats = useMemo(() => {
    const ativos = leads.filter(l => !['fechado', 'perdido'].includes(l.status));
    const fechados = leads.filter(l => l.status === 'fechado').length;
    const emNegociacao = leads.filter(l => l.status === 'negociacao').length;
    const followups = leads.filter(l => l.data_proximo_contato && !['fechado', 'perdido'].includes(l.status))
      .sort((a, b) => (a.data_proximo_contato || '').localeCompare(b.data_proximo_contato || ''))
      .slice(0, 5);
    const leadsMes = leads.filter(l => l.created_date >= inicioMesStr && l.created_date <= fimMesStr).length;
    const taxaConversao = leads.length > 0 ? Math.round((fechados / leads.length) * 100) : 0;
    return { ativos, fechados, emNegociacao, followups, leadsMes, taxaConversao };
  }, [leads, inicioMesStr, fimMesStr]);

  // ── Insights Automáticos ──
  const insights = useMemo(() => {
    const lista = [];
    if (resumo.emAndamento > 0) lista.push(`Você possui ${resumo.emAndamento} processo${resumo.emAndamento > 1 ? 's' : ''} em andamento.`);
    if (resumo.aguardandoDocs > 0) lista.push(`${resumo.aguardandoDocs} processo${resumo.aguardandoDocs > 1 ? 's' : ''} aguardando documentos.`);
    if (resumo.aguardandoTaxas > 0) lista.push(`${resumo.aguardandoTaxas} processo${resumo.aguardandoTaxas > 1 ? 's' : ''} aguardando taxas.`);
    if (prioridades.parados.length > 0) lista.push(`${prioridades.parados.length} processo${prioridades.parados.length > 1 ? 's' : ''} sem atualização há mais de 7 dias.`);
    if (prioridades.cobrancasPendentes.length > 0) lista.push(`${prioridades.cobrancasPendentes.length} cobrança${prioridades.cobrancasPendentes.length > 1 ? 's' : ''} pendente${prioridades.cobrancasPendentes.length > 1 ? 's' : ''} aguardando pagamento.`);
    if (financeiro.inadimplentes > 0) lista.push(`${financeiro.inadimplentes} cliente${financeiro.inadimplentes > 1 ? 's' : ''} inadimplente${financeiro.inadimplentes > 1 ? 's' : ''}.`);
    if (resumo.pendentes > 0) lista.push(`${resumo.pendentes} notificação${resumo.pendentes > 1 ? 'ões' : ''} WhatsApp pendente${resumo.pendentes > 1 ? 's' : ''} de envio.`);
    if (comunicacao.enviadasHoje > 0) lista.push(`${comunicacao.enviadasHoje} notificação${comunicacao.enviadasHoje > 1 ? 'ões' : ''} enviada${comunicacao.enviadasHoje > 1 ? 's' : ''} hoje.`);
    if (prioridades.vencidos.length > 0) lista.push(`${prioridades.vencidos.length} processo${prioridades.vencidos.length > 1 ? 's' : ''} com prazo vencido.`);
    if (resumo.finalizadosSemana > 0) lista.push(`${resumo.finalizadosSemana} processo${resumo.finalizadosSemana > 1 ? 's' : ''} finalizado${resumo.finalizadosSemana > 1 ? 's' : ''} esta semana. ✅`);
    if (leadsStats.ativos.length > 0) lista.push(`${leadsStats.ativos.length} lead${leadsStats.ativos.length > 1 ? 's' : ''} ativo${leadsStats.ativos.length > 1 ? 's' : ''} no funil comercial.`);
    if (leadsStats.followups.length > 0) lista.push(`${leadsStats.followups.length} lead${leadsStats.followups.length > 1 ? 's' : ''} com follow-up pendente. 📞`);
    if (leadsStats.emNegociacao > 0) lista.push(`${leadsStats.emNegociacao} lead${leadsStats.emNegociacao > 1 ? 's' : ''} em negociação — totalizando R$ ${leads.filter(l => l.status === 'negociacao').reduce((acc, l) => acc + (l.valor_orcamento || 0), 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}.`);
    if (lista.length === 0) lista.push('Tudo em ordem! Nenhum alerta pendente no momento. 🎉');
    return lista;
  }, [resumo, prioridades, financeiro, comunicacao, leadsStats]);

  function getClienteNome(id) {
    return clientes.find(c => c.id === id)?.nome || '—';
  }

  const nomeUsuario = user?.full_name?.split(' ')[0] || 'Despachante';

  return (
    <div className="p-6 max-w-7xl mx-auto">
      {/* ── CABEÇALHO ── */}
      <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
        <div>
          <p className="text-xs text-muted-foreground uppercase tracking-wide">
            {format(hoje, "EEEE, d 'de' MMMM 'de' yyyy", { locale: ptBR })}
          </p>
          <h1 className="text-2xl font-bold text-foreground mt-0.5">Bom dia, {nomeUsuario}</h1>
        </div>
        <Link to="/app/processos/novo">
          <Button className="gap-2"><Plus className="w-4 h-4" /> Novo Processo</Button>
        </Link>
      </div>

      {/* ── INSIGHTS ── */}
      <div className="bg-gradient-to-r from-primary/5 to-primary/10 rounded-xl border border-primary/20 p-5 mb-6">
        <div className="flex items-center gap-2 mb-3">
          <div className="w-7 h-7 rounded-full bg-primary flex items-center justify-center">
            <Sparkles className="w-3.5 h-3.5 text-primary-foreground" />
          </div>
          <h2 className="text-sm font-bold text-foreground">Insights do Dia</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
          {insights.map((insight, i) => (
            <div key={i} className="flex items-start gap-2 text-sm text-foreground/80">
              <span className="text-primary mt-1 flex-shrink-0">•</span>
              <span>{insight}</span>
            </div>
          ))}
        </div>
      </div>

      {/* ── RESUMO DO DIA ── */}
      <div className="bg-card rounded-xl border border-border shadow-sm p-5 mb-6">
        <h2 className="text-sm font-semibold text-foreground mb-4 flex items-center gap-2">
          <Calendar className="w-4 h-4 text-primary" /> Resumo do Dia
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          <ResumoItem icon={FileText} label="Em andamento" value={resumo.emAndamento} color="blue" />
          <ResumoItem icon={FileText} label="Aguardando docs" value={resumo.aguardandoDocs} color="yellow" />
          <ResumoItem icon={DollarSign} label="Aguardando taxas" value={resumo.aguardandoTaxas} color="orange" />
          <ResumoItem icon={CheckCircle} label="Finalizados (semana)" value={resumo.finalizadosSemana} color="green" />
          <ResumoItem icon={Bell} label="Notif. pendentes" value={resumo.pendentes} color="purple" />
        </div>
      </div>

      {/* ── CARDS PRINCIPAIS ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        {/* Prioridades */}
        <CardSection
          icon={AlertTriangle} iconColor="text-orange-500" iconBg="bg-orange-100"
          title="Prioridades do Dia"
          badge={prioridades.parados.length + prioridades.vencidos.length + prioridades.cobrancasPendentes.length}
        >
          {(prioridades.parados.length + prioridades.vencidos.length + prioridades.vencendo.length + prioridades.cobrancasPendentes.length) === 0 ? (
            <EmptyState icon={CheckCircle} text="Nenhuma prioridade pendente. Tudo sob controle!" />
          ) : (
            <div className="space-y-2">
              {prioridades.parados.length > 0 && (
                <AlertRow to="/app/processos" icon={Clock} text={`${prioridades.parados.length} processo${prioridades.parados.length > 1 ? 's' : ''} sem atualização há +7 dias`} color="orange" />
              )}
              {prioridades.vencidos.length > 0 && (
                <AlertRow to="/app/processos" icon={AlertTriangle} text={`${prioridades.vencidos.length} processo${prioridades.vencidos.length > 1 ? 's' : ''} com prazo vencido`} color="red" />
              )}
              {prioridades.vencendo.length > 0 && (
                <AlertRow to="/app/processos" icon={Calendar} text={`${prioridades.vencendo.length} processo${prioridades.vencendo.length > 1 ? 's' : ''} vencendo em até 7 dias`} color="yellow" />
              )}
              {prioridades.cobrancasPendentes.length > 0 && (
                <AlertRow to="/app/financeiro" icon={DollarSign} text={`${prioridades.cobrancasPendentes.length} cobrança${prioridades.cobrancasPendentes.length > 1 ? 's' : ''} pendente${prioridades.cobrancasPendentes.length > 1 ? 's' : ''}`} color="red" />
              )}
            </div>
          )}
        </CardSection>

        {/* Financeiro */}
        <CardSection icon={TrendingUp} iconColor="text-green-600" iconBg="bg-green-100" title="Financeiro Inteligente">
          <div className="grid grid-cols-2 gap-3 mb-3">
            <MiniKpi label="Recebido no mês" value={`R$ ${financeiro.recebidoMes.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`} color="green" />
            <MiniKpi label="Pendente" value={`R$ ${financeiro.pendente.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`} color="orange" />
            <MiniKpi label="Previsão 30 dias" value={`R$ ${financeiro.previsao.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`} color="blue" />
            <MiniKpi label="Inadimplentes" value={financeiro.inadimplentes} color="red" suffix=" clientes" />
          </div>
          <Link to="/app/financeiro" className="text-xs text-primary hover:underline flex items-center gap-1">
            Ver financeiro <ArrowRight className="w-3 h-3" />
          </Link>
        </CardSection>

        {/* Comunicação */}
        <CardSection icon={MessageSquare} iconColor="text-blue-600" iconBg="bg-blue-100" title="Comunicação">
          <div className="grid grid-cols-2 gap-3 mb-3">
            <MiniKpi label="Enviadas hoje" value={comunicacao.enviadasHoje} color="blue" />
            <MiniKpi label="Pendentes" value={comunicacao.pendentes} color="yellow" />
            <MiniKpi label="Total" value={comunicacao.total} color="purple" suffix=" notificações" />
            <div>
              <p className="text-xs text-muted-foreground mb-1">Último envio</p>
              <p className="text-sm font-bold text-foreground truncate">
                {comunicacao.ultima ? getClienteNome(comunicacao.ultima.cliente_id) : '—'}
              </p>
            </div>
          </div>
          {comunicacao.topClientes.length > 0 && (
            <div className="mb-3">
              <p className="text-xs text-muted-foreground mb-1">Mais notificados:</p>
              {comunicacao.topClientes.map((tc, i) => (
                <span key={i} className="text-xs text-foreground/70">
                  {tc.nome} ({tc.count}){i < comunicacao.topClientes.length - 1 ? ', ' : ''}
                </span>
              ))}
            </div>
          )}
          <Link to="/app/notificacoes" className="text-xs text-primary hover:underline flex items-center gap-1">
            Ver notificações <ArrowRight className="w-3 h-3" />
          </Link>
        </CardSection>

        {/* Desempenho */}
        <CardSection icon={Target} iconColor="text-purple-600" iconBg="bg-purple-100" title="Desempenho">
          <div className="grid grid-cols-2 gap-3 mb-3">
            <MiniKpi label="Processos ativos" value={desempenho.ativos} color="blue" />
            <MiniKpi label="Concluídos no mês" value={desempenho.concluidosMes} color="green" />
            <MiniKpi label="Taxa de conclusão" value={`${desempenho.taxaConclusao}%`} color="purple" />
            <MiniKpi label="Tempo médio" value={desempenho.tempoMedio} color="yellow" suffix=" dias" />
          </div>
        </CardSection>
      </div>

      {/* ── CARDS PRINCIPAIS (CONT.) ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        {/* Leads Comercial */}
        <CardSection icon={UserPlus} iconColor="text-cyan-600" iconBg="bg-cyan-100" title="Funil Comercial">
          <div className="grid grid-cols-2 gap-3 mb-3">
            <MiniKpi label="Leads no funil" value={leadsStats.ativos.length} color="cyan" />
            <MiniKpi label="Convertidos" value={leadsStats.fechados} color="green" />
            <MiniKpi label="Em negociação" value={leadsStats.emNegociacao} color="orange" />
            <MiniKpi label="Taxa conversão" value={`${leadsStats.taxaConversao}%`} color="blue" />
          </div>
          <Link to="/app/leads" className="text-xs text-primary hover:underline flex items-center gap-1">
            Ver funil comercial <ArrowRight className="w-3 h-3" />
          </Link>
        </CardSection>

        {/* Follow-ups de Leads */}
        {leadsStats.followups.length > 0 && (
          <CardSection icon={Calendar} iconColor="text-purple-600" iconBg="bg-purple-100" title="Follow-ups Pendentes">
            <div className="space-y-2">
              {leadsStats.followups.map(l => (
                <Link key={l.id} to="/app/leads" className="flex items-center justify-between p-2 rounded-lg bg-purple-50 border border-purple-100 hover:bg-purple-100 transition-colors">
                  <span className="text-sm font-medium text-purple-800 truncate flex-1">{l.nome}</span>
                  <span className="text-xs text-purple-600 flex items-center gap-1 ml-2 flex-shrink-0">
                    <Calendar className="w-3 h-3" />
                    {l.data_proximo_contato ? format(parseISO(l.data_proximo_contato), 'dd/MM') : '—'}
                  </span>
                </Link>
              ))}
            </div>
          </CardSection>
        )}
      </div>

      {/* ── PROCESSOS RECENTES ── */}
      <div className="bg-card rounded-xl border border-border shadow-sm mb-6">
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-primary" />
            <h2 className="text-sm font-semibold">Processos Recentes</h2>
          </div>
          <Link to="/app/processos">
            <Button variant="ghost" size="sm" className="text-primary text-xs">Ver todos</Button>
          </Link>
        </div>
        <div className="divide-y divide-border">
          {processos.length === 0 ? (
            <div className="py-12 text-center text-muted-foreground text-sm">
              Nenhum processo cadastrado.{' '}
              <Link to="/app/processos/novo" className="text-primary underline">Criar primeiro processo</Link>
            </div>
          ) : (
            processos.slice(0, 6).map(p => (
              <Link key={p.id} to={`/app/processos/${p.id}`} className="flex items-center gap-4 px-5 py-3 hover:bg-muted/40 transition-colors">
                <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                  <FileText className="w-4 h-4 text-primary" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-foreground truncate">
                    #{p.numero || (p.id || '').slice(-6).toUpperCase()}
                  </p>
                  <p className="text-xs text-muted-foreground flex items-center gap-1">
                    <Users className="w-3 h-3" />
                    {getClienteNome(p.cliente_id)}
                    {p.prazo_estimado && (
                      <span className="ml-2 flex items-center gap-1">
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
      </div>

      {/* ── ASSISTENTE IA (BREVEMENTE) ── */}
      <div className="bg-card rounded-xl border border-border border-dashed shadow-sm p-6 text-center opacity-60 hover:opacity-80 transition-opacity">
        <div className="flex items-center justify-center gap-3 mb-1">
          <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
            <Zap className="w-4 h-4 text-primary" />
          </div>
          <p className="text-sm font-semibold text-muted-foreground">Assistente IA em breve</p>
        </div>
        <p className="text-xs text-muted-foreground">"Quais processos estão atrasados?", "Quem está inadimplente?", "Gere uma cobrança para João Silva."</p>
      </div>
    </div>
  );
}