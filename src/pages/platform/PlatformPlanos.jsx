import { useState, useMemo } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Crown, Save, Building2, DollarSign, Users, TrendingUp, ArrowLeftRight, Clock } from 'lucide-react';
import { toast } from 'sonner';
import { PLANOS_INFO, safeFormat } from '@/utils/platformData';
import PlatformSectionCard from '@/components/platform/PlatformSectionCard';

export default function PlatformPlanos() {
  const qc = useQueryClient();
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({});

  const { data: planos = [] } = useQuery({ queryKey: ['planos_platform'], queryFn: () => base44.entities.PlanoEmpresa.list() });
  const { data: usuarios = [] } = useQuery({ queryKey: ['usuarios_platform'], queryFn: () => base44.entities.User.list() });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.PlanoEmpresa.update(id, data),
    onSuccess: () => {
      qc.invalidateQueries(['planos_platform']);
      toast.success('Plano atualizado com sucesso!');
      setEditing(null);
    },
    onError: (e) => toast.error(e.message || 'Erro ao atualizar plano.'),
  });

  function startEdit(plano) {
    setEditing(plano.id);
    setForm({
      plano: plano.plano,
      processos_limite: plano.processos_limite,
      usuarios_limite: plano.usuarios_limite,
      creditos_ia_limite: plano.creditos_ia_limite,
      automacoes_limite: plano.automacoes_limite,
      ativo: plano.ativo,
    });
  }

  function applyPreset(preset) {
    const info = PLANOS_INFO[preset];
    if (info) {
      setForm({
        ...form,
        plano: preset,
        creditos_ia_limite: info.creditos,
        usuarios_limite: info.usuarios,
        automacoes_limite: info.automacoes,
      });
    }
  }

  function save(id) {
    updateMutation.mutate({ id, data: form });
  }

  const planStats = useMemo(() => {
    const stats = {};
    Object.keys(PLANOS_INFO).forEach(key => {
      const companies = planos.filter(p => p.plano === key);
      stats[key] = {
        count: companies.length,
        revenue: companies.length * PLANOS_INFO[key].precoMensal,
        companies,
      };
    });
    return stats;
  }, [planos]);

  const totalRevenue = useMemo(() => Object.values(planStats).reduce((s, p) => s + p.revenue, 0), [planStats]);

  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto">
      <div className="mb-6">
        <h1 className="text-xl sm:text-2xl font-bold text-white">Planos & Assinaturas</h1>
        <p className="text-sm text-slate-400 mt-0.5">Gerencie planos, limites e receita potencial</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        {Object.entries(PLANOS_INFO).map(([key, info]) => (
          <div key={key} className={`bg-slate-900 border ${info.border} rounded-xl p-5`}>
            <div className="flex items-center justify-between mb-3">
              <div className={`w-10 h-10 rounded-xl ${info.bg} flex items-center justify-center`}>
                <Crown className={`w-5 h-5 ${info.cor}`} />
              </div>
              <span className="text-2xl font-bold text-white">{planStats[key]?.count || 0}</span>
            </div>
            <p className={`text-sm font-bold ${info.cor}`}>{info.nome}</p>
            <div className="mt-2 space-y-0.5">
              <p className="text-xs text-slate-500">{info.creditos} créditos IA/mês</p>
              <p className="text-xs text-slate-500">{info.usuarios === -1 ? '∞' : info.usuarios} usuários</p>
              <p className="text-xs text-slate-400 mt-1.5 flex items-center gap-1">
                <DollarSign className="w-3 h-3" /> Receita potencial: <span className="text-slate-200 font-medium">R$ {(planStats[key]?.revenue || 0).toLocaleString('pt-BR')}/mês</span>
              </p>
            </div>
          </div>
        ))}
      </div>

      <div className="bg-slate-900 border border-indigo-500/20 rounded-xl p-5 mb-6 flex items-center gap-4">
        <div className="w-12 h-12 rounded-xl bg-indigo-500/10 flex items-center justify-center flex-shrink-0">
          <DollarSign className="w-6 h-6 text-indigo-400" />
        </div>
        <div>
          <p className="text-xs text-slate-500">Receita Potencial Total Estimada</p>
          <p className="text-2xl font-bold text-white">R$ {totalRevenue.toLocaleString('pt-BR')}<span className="text-sm font-normal text-slate-500">/mês</span></p>
          <p className="text-[11px] text-slate-600 mt-0.5">Baseada nos planos atuais · Para planejamento futuro · Sem cobrança ativa</p>
        </div>
      </div>

      {Object.entries(PLANOS_INFO).map(([planoKey, info]) => {
        const companies = planStats[planoKey]?.companies || [];
        if (companies.length === 0) return null;
        return (
          <div key={planoKey} className="mb-6">
            <div className="flex items-center gap-2 mb-3">
              <Crown className={`w-4 h-4 ${info.cor}`} />
              <h2 className="text-sm font-semibold text-white">{info.nome}</h2>
              <span className="text-xs text-slate-500">({companies.length} empresas)</span>
            </div>
            <div className="space-y-3">
              {companies.map(plano => {
                const owner = usuarios.find(u => u.id === plano.empresa_id);
                const isEditing = editing === plano.id;
                const wasModified = plano.updated_date && plano.updated_date !== plano.created_date;
                return (
                  <div key={plano.id} className="bg-slate-900 border border-slate-800 rounded-xl p-5">
                    <div className="flex items-start justify-between mb-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-slate-800 flex items-center justify-center">
                          <Building2 className="w-5 h-5 text-slate-400" />
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-white">{owner?.full_name || owner?.email || '—'}</p>
                          <p className="text-xs text-slate-500">{owner?.email || plano.empresa_id?.slice(0, 12)}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] text-slate-600 flex items-center gap-1">
                          <Clock className="w-3 h-3" /> {safeFormat(plano.created_date, 'dd/MM/yyyy')}
                        </span>
                        {wasModified && (
                          <span className="text-[11px] text-amber-500/70 flex items-center gap-1" title={`Última modificação: ${safeFormat(plano.updated_date, 'dd/MM/yyyy')}`}>
                            <ArrowLeftRight className="w-3 h-3" /> {safeFormat(plano.updated_date, 'dd/MM/yyyy')}
                          </span>
                        )}
                        <span className={`text-xs px-2 py-0.5 rounded-full ${plano.ativo ? 'bg-emerald-500/10 text-emerald-400' : 'bg-red-500/10 text-red-400'}`}>
                          {plano.ativo ? 'Ativa' : 'Suspensa'}
                        </span>
                      </div>
                    </div>

                    {isEditing ? (
                      <div className="space-y-4">
                        <div className="flex gap-2">
                          {Object.entries(PLANOS_INFO).map(([key, p]) => (
                            <button key={key} onClick={() => applyPreset(key)}
                              className={`flex-1 px-3 py-2 rounded-lg text-xs font-medium border transition-colors ${form.plano === key ? `${p.bg} ${p.cor} border-current` : 'border-slate-700 text-slate-400 hover:bg-slate-800'}`}>
                              {p.nome}
                            </button>
                          ))}
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="text-xs text-slate-400">Créditos IA/mês</label>
                            <input type="number" value={form.creditos_ia_limite ?? 0} onChange={e => setForm({ ...form, creditos_ia_limite: parseInt(e.target.value) || 0 })}
                              className="w-full mt-1 h-9 px-3 rounded-lg bg-slate-800 border border-slate-700 text-sm text-slate-200 focus:outline-none focus:border-indigo-500/50" />
                          </div>
                          <div>
                            <label className="text-xs text-slate-400">Limite de usuários</label>
                            <input type="number" value={form.usuarios_limite ?? 1} onChange={e => setForm({ ...form, usuarios_limite: parseInt(e.target.value) || 1 })}
                              className="w-full mt-1 h-9 px-3 rounded-lg bg-slate-800 border border-slate-700 text-sm text-slate-200 focus:outline-none focus:border-indigo-500/50" />
                          </div>
                          <div>
                            <label className="text-xs text-slate-400">Limite de processos</label>
                            <input type="number" value={form.processos_limite ?? 30} onChange={e => setForm({ ...form, processos_limite: parseInt(e.target.value) || 30 })}
                              className="w-full mt-1 h-9 px-3 rounded-lg bg-slate-800 border border-slate-700 text-sm text-slate-200 focus:outline-none focus:border-indigo-500/50" />
                          </div>
                          <div>
                            <label className="text-xs text-slate-400">Limite de automações</label>
                            <input type="number" value={form.automacoes_limite ?? 0} onChange={e => setForm({ ...form, automacoes_limite: parseInt(e.target.value) || 0 })}
                              className="w-full mt-1 h-9 px-3 rounded-lg bg-slate-800 border border-slate-700 text-sm text-slate-200 focus:outline-none focus:border-indigo-500/50" />
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <input type="checkbox" id={`ativo-${plano.id}`} checked={form.ativo ?? true} onChange={e => setForm({ ...form, ativo: e.target.checked })} className="w-4 h-4 rounded accent-indigo-500" />
                          <label htmlFor={`ativo-${plano.id}`} className="text-xs text-slate-400">Empresa ativa</label>
                        </div>
                        <div className="flex gap-2">
                          <button onClick={() => save(plano.id)} disabled={updateMutation.isPending}
                            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-500 hover:bg-indigo-600 text-white text-sm font-medium transition-colors">
                            <Save className="w-4 h-4" /> Salvar
                          </button>
                          <button onClick={() => setEditing(null)} className="px-4 py-2 rounded-lg border border-slate-700 text-slate-300 hover:bg-slate-800 text-sm font-medium">Cancelar</button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center gap-4 text-xs">
                        <span className="text-slate-400">IA: <span className="text-slate-200 font-medium">{plano.creditos_ia_limite ?? 0} cr/mês</span></span>
                        <span className="text-slate-400">Usuários: <span className="text-slate-200 font-medium">{plano.usuarios_limite === -1 ? '∞' : plano.usuarios_limite}</span></span>
                        <span className="text-slate-400">Processos: <span className="text-slate-200 font-medium">{plano.processos_limite === -1 ? '∞' : plano.processos_limite}</span></span>
                        <span className="text-slate-400">Automações: <span className="text-slate-200 font-medium">{plano.automacoes_limite ?? 0}/mês</span></span>
                        <button onClick={() => startEdit(plano)} className="ml-auto px-3 py-1.5 rounded-lg border border-slate-700 text-slate-300 hover:bg-slate-800 text-xs font-medium flex items-center gap-1.5">
                          <ArrowLeftRight className="w-3.5 h-3.5" /> Alterar Plano
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}

      {planos.length === 0 && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl py-12 text-center">
          <Crown className="w-10 h-10 mx-auto mb-3 text-slate-700" />
          <p className="text-sm text-slate-500">Nenhuma empresa com plano configurado.</p>
        </div>
      )}
    </div>
  );
}