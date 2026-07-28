import { useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Building2, Crown, Users, FileText, Zap, Brain, Plug, Clock, CheckCircle2, XCircle, UserPlus, TrendingUp } from 'lucide-react';
import { PLANOS_INFO, TIPOS_IA, safeFormat, buildDailySeries } from '@/utils/platformData';
import PlatformKpiCard from '@/components/platform/PlatformKpiCard';
import PlatformSectionCard from '@/components/platform/PlatformSectionCard';
import CreditEvolutionChart from '@/components/platform/CreditEvolutionChart';
import WeeklyBetaReport from '@/components/platform/WeeklyBetaReport';
import EmpresaFinancialReport from '@/components/platform/EmpresaFinancialReport';

export default function PlatformEmpresaDetalhe() {
  const { empresaId } = useParams();
  const navigate = useNavigate();

  const { data: planos = [] } = useQuery({ queryKey: ['planos_platform'], queryFn: () => base44.entities.PlanoEmpresa.list() });
  const { data: usuarios = [] } = useQuery({ queryKey: ['usuarios_platform'], queryFn: () => base44.entities.User.list() });
  const { data: usoIA = [] } = useQuery({ queryKey: ['uso_ia_empresa', empresaId], queryFn: () => base44.entities.UsoIA.filter({ empresa_id: empresaId }) });
  const { data: processos = [] } = useQuery({ queryKey: ['processos_empresa', empresaId], queryFn: () => base44.entities.Processo.filter({ empresa_id: empresaId }) });
  const { data: logs = [] } = useQuery({ queryKey: ['logs_empresa', empresaId], queryFn: () => base44.entities.LogIntegracao.filter({ empresa_id: empresaId }) });
  const { data: convites = [] } = useQuery({ queryKey: ['convites_empresa', empresaId], queryFn: () => base44.entities.ConviteEquipe.filter({ empresa_id: empresaId }) });

  const plano = planos.find(p => p.empresa_id === empresaId);
  const owner = usuarios.find(u => u.id === empresaId);
  const teamMembers = usuarios.filter(u => u.empresa_id === empresaId || u.id === empresaId);
  const info = plano ? PLANOS_INFO[plano.plano] : {};

  const totalCreditos = useMemo(() => usoIA.reduce((s, u) => s + (u.creditos_estimados || 0), 0), [usoIA]);
  const totalCache = useMemo(() => usoIA.filter(u => u.usou_cache).length, [usoIA]);
  const processosAtivos = useMemo(() => processos.filter(p => p.status !== 'cancelado' && p.status !== 'finalizado').length, [processos]);

  const creditSeries = useMemo(() => buildDailySeries(usoIA, 'created_date', dayRecords => dayRecords.reduce((s, r) => s + (r.creditos_estimados || 0), 0), 30), [usoIA]);

  const timeline = useMemo(() => {
    const events = [];
    if (plano?.created_date) events.push({ date: plano.created_date, icon: Building2, color: 'text-emerald-400', title: 'Empresa cadastrada na plataforma', desc: `Plano ${PLANOS_INFO[plano.plano]?.nome || plano.plano}` });
    if (plano?.updated_date && plano.updated_date !== plano.created_date) events.push({ date: plano.updated_date, icon: Crown, color: 'text-amber-400', title: 'Plano ou limites atualizados', desc: `Configuração modificada` });
    processos.slice(0, 20).forEach(p => events.push({ date: p.created_date, icon: FileText, color: 'text-blue-400', title: `Processo ${p.numero || p.id.slice(0, 8)} criado`, desc: `Status: ${p.status}` }));
    usoIA.slice(0, 20).forEach(u => events.push({ date: u.created_date, icon: Brain, color: 'text-purple-400', title: `${TIPOS_IA[u.tipo]?.label || 'IA'} executada`, desc: `${u.creditos_estimados || 0} créditos${u.usou_cache ? ' (cache)' : ''}` }));
    logs.slice(0, 15).forEach(log => events.push({ date: log.created_date || log.data_evento, icon: Plug, color: log.status === 'sucesso' ? 'text-emerald-400' : 'text-red-400', title: log.acao, desc: log.integration_type?.replace(/_/g, ' ') }));
    convites.forEach(c => events.push({ date: c.created_date || c.criado_em, icon: UserPlus, color: 'text-cyan-400', title: `Convite enviado para ${c.email}`, desc: `Perfil: ${c.perfil_interno} · ${c.status}` }));
    return events.filter(e => e.date).sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 30);
  }, [plano, processos, usoIA, logs, convites]);

  if (!plano) {
    return (
      <div className="p-6 max-w-4xl mx-auto">
        <button onClick={() => navigate('/platform/empresas')} className="flex items-center gap-2 text-sm text-slate-400 hover:text-white mb-4">
          <ArrowLeft className="w-4 h-4" /> Voltar para Empresas
        </button>
        <div className="bg-slate-900 border border-slate-800 rounded-xl py-16 text-center">
          <Building2 className="w-12 h-12 mx-auto mb-3 text-slate-700" />
          <p className="text-sm text-slate-500">Empresa não encontrada.</p>
        </div>
      </div>
    );
  }

  const limiteCreditos = plano.creditos_ia_limite ?? 0;
  const pct = limiteCreditos > 0 ? Math.min(100, Math.round((totalCreditos / limiteCreditos) * 100)) : 0;

  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto">
      <button onClick={() => navigate('/platform/empresas')} className="flex items-center gap-2 text-sm text-slate-400 hover:text-white mb-4">
        <ArrowLeft className="w-4 h-4" /> Voltar para Empresas
      </button>

      <div className="flex flex-col sm:flex-row sm:items-center gap-4 mb-6">
        <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center flex-shrink-0">
          <Building2 className="w-7 h-7 text-white" />
        </div>
        <div className="flex-1">
          <h1 className="text-xl sm:text-2xl font-bold text-white">{owner?.full_name || owner?.email || 'Empresa'}</h1>
          <p className="text-sm text-slate-400">{owner?.email}</p>
        </div>
        <span className={`text-xs px-3 py-1.5 rounded-full font-medium ${info.bg} ${info.cor} self-start`}>
          <Crown className="w-3 h-3 inline mr-1" />{info.nome}
        </span>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-6">
        <PlatformKpiCard icon={FileText} label="Processos ativos" value={processosAtivos} sub={`${processos.length} total`} color="bg-blue-500/10 text-blue-400" />
        <PlatformKpiCard icon={Users} label="Usuários" value={teamMembers.length} sub={`${convites.filter(c => c.status === 'pendente').length} convites pendentes`} color="bg-cyan-500/10 text-cyan-400" />
        <PlatformKpiCard icon={Zap} label="Créditos IA consumidos" value={totalCreditos} sub={limiteCreditos > 0 ? `${pct}% do limite` : 'sem limite'} color="bg-orange-500/10 text-orange-400" />
        <PlatformKpiCard icon={TrendingUp} label="Cache hits" value={totalCache} sub={`${totalCache * 3} créditos poupados`} color="bg-emerald-500/10 text-emerald-400" />
      </div>

      {limiteCreditos > 0 && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 mb-6">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-semibold text-white">Uso de Créditos de IA</h3>
            <span className={`text-sm font-bold ${pct >= 100 ? 'text-red-400' : pct >= 80 ? 'text-orange-400' : 'text-emerald-400'}`}>{totalCreditos} / {limiteCreditos} ({pct}%)</span>
          </div>
          <div className="w-full h-3 bg-slate-800 rounded-full overflow-hidden">
            <div className={`h-full rounded-full transition-all ${pct >= 100 ? 'bg-red-500' : pct >= 80 ? 'bg-orange-500' : 'bg-emerald-500'}`} style={{ width: `${pct}%` }} />
          </div>
        </div>
      )}

      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden mb-6">
        <div className="flex items-center gap-2.5 px-5 py-4 border-b border-slate-800">
          <div className="w-8 h-8 rounded-lg bg-orange-500/10 flex items-center justify-center"><Zap className="w-4 h-4 text-orange-400" /></div>
          <div><h3 className="text-sm font-semibold text-white">Evolução de Consumo de IA</h3><p className="text-xs text-slate-500">Últimos 30 dias</p></div>
        </div>
        <div className="p-4"><CreditEvolutionChart data={creditSeries} /></div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6">
        <PlatformSectionCard icon={Brain} title="Histórico de Consumo de IA" subtitle={`${usoIA.length} execuções`}>
          {usoIA.length > 0 ? (
            <div className="space-y-1.5 max-h-72 overflow-y-auto scrollbar-thin">
              {usoIA.slice(0, 30).map(u => {
                const tipoInfo = TIPOS_IA[u.tipo] || { label: u.tipo, bg: 'bg-slate-700', text: 'text-slate-400' };
                return (
                  <div key={u.id} className="flex items-center gap-3 p-2.5 rounded-lg hover:bg-slate-800/50">
                    <span className={`text-xs px-2 py-0.5 rounded-full ${tipoInfo.bg} ${tipoInfo.text}`}>{tipoInfo.label}</span>
                    <span className="text-xs text-slate-400 flex-1">{u.usou_cache ? 'Usou cache' : 'Execução normal'}</span>
                    <span className="text-xs text-orange-400 font-medium">{u.creditos_estimados} cr</span>
                    {u.created_date && <span className="text-[11px] text-slate-600">{safeFormat(u.created_date, 'dd/MM HH:mm')}</span>}
                  </div>
                );
              })}
            </div>
          ) : <p className="text-sm text-slate-500 text-center py-8">Nenhuma execução de IA.</p>}
        </PlatformSectionCard>

        <PlatformSectionCard icon={Plug} title="Histórico de Integrações" subtitle={`${logs.length} registros`}>
          {logs.length > 0 ? (
            <div className="space-y-1.5 max-h-72 overflow-y-auto scrollbar-thin">
              {logs.slice(0, 30).map(log => (
                <div key={log.id} className="flex items-center gap-3 p-2.5 rounded-lg hover:bg-slate-800/50">
                  {log.status === 'sucesso' ? <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" /> : <XCircle className="w-4 h-4 text-red-400 flex-shrink-0" />}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-slate-200 truncate">{log.acao}</p>
                    <p className="text-xs text-slate-500 capitalize">{log.integration_type?.replace(/_/g, ' ')}</p>
                  </div>
                  <span className="text-[11px] text-slate-600">{safeFormat(log.created_date || log.data_evento, 'dd/MM HH:mm')}</span>
                </div>
              ))}
            </div>
          ) : <p className="text-sm text-slate-500 text-center py-8">Nenhuma integração executada.</p>}
        </PlatformSectionCard>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6">
        <PlatformSectionCard icon={Users} title="Usuários Vinculados" subtitle={`${teamMembers.length} membros`}>
          <div className="space-y-1.5">
            {teamMembers.map(u => (
              <div key={u.id} className="flex items-center gap-3 p-2.5 rounded-lg hover:bg-slate-800/50">
                <div className="w-8 h-8 rounded-full bg-slate-800 flex items-center justify-center flex-shrink-0">
                  <span className="text-xs font-bold text-slate-300">{(u.full_name || u.email || '?').charAt(0).toUpperCase()}</span>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-slate-200 truncate">{u.full_name || 'Sem nome'}</p>
                  <p className="text-xs text-slate-500 truncate">{u.email}</p>
                </div>
                <span className="text-xs text-slate-500 capitalize">{u.perfil_interno || u.role}</span>
              </div>
            ))}
          </div>
        </PlatformSectionCard>

        <PlatformSectionCard icon={Clock} title="Linha do Tempo de Eventos" subtitle="Últimos 30 eventos">
          {timeline.length > 0 ? (
            <div className="space-y-1.5 max-h-72 overflow-y-auto scrollbar-thin">
              {timeline.map((event, i) => {
                const Icon = event.icon;
                return (
                  <div key={i} className="flex items-start gap-3 p-2.5 rounded-lg hover:bg-slate-800/50">
                    <div className="w-7 h-7 rounded-lg bg-slate-800 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <Icon className={`w-3.5 h-3.5 ${event.color}`} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-slate-200">{event.title}</p>
                      <p className="text-xs text-slate-500 truncate">{event.desc}</p>
                    </div>
                    <span className="text-[11px] text-slate-600 whitespace-nowrap">{safeFormat(event.date, 'dd/MM HH:mm')}</span>
                  </div>
                );
              })}
            </div>
          ) : <p className="text-sm text-slate-500 text-center py-8">Nenhum evento registrado.</p>}
        </PlatformSectionCard>
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden mb-6">
        <div className="px-5 py-4 border-b border-slate-800">
          <h3 className="text-sm font-semibold text-white">Relatório Financeiro da Empresa</h3>
          <p className="text-xs text-slate-500 mt-0.5">Cobranças, recebimentos e faturamento</p>
        </div>
        <div className="p-4 sm:p-5">
          <EmpresaFinancialReport empresaId={empresaId} />
        </div>
      </div>

      <WeeklyBetaReport usoIA={usoIA} empresaId={empresaId} />
    </div>
  );
}