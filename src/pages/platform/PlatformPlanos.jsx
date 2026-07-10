import { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Crown, Save, Check, Building2 } from 'lucide-react';
import { toast } from 'sonner';

const PLANOS_INFO = {
  start: { nome: 'Start', cor: 'text-blue-400', bg: 'bg-blue-500/10', creditos: 0, usuarios: 1, automacoes: 0 },
  pro: { nome: 'Pro', cor: 'text-emerald-400', bg: 'bg-emerald-500/10', creditos: 300, usuarios: 5, automacoes: 100 },
  premium: { nome: 'Premium', cor: 'text-purple-400', bg: 'bg-purple-500/10', creditos: 2000, usuarios: 20, automacoes: 1000 },
};

export default function PlatformPlanos() {
  const qc = useQueryClient();
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({});

  const { data: planos = [] } = useQuery({
    queryKey: ['planos_platform'],
    queryFn: () => base44.entities.PlanoEmpresa.list(),
  });

  const { data: usuarios = [] } = useQuery({
    queryKey: ['usuarios_platform'],
    queryFn: () => base44.entities.User.list(),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.PlanoEmpresa.update(id, data),
    onSuccess: () => {
      qc.invalidateQueries(['planos_platform']);
      toast.success('Plano atualizado!');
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

  return (
    <div className="p-4 sm:p-6 max-w-5xl mx-auto">
      <div className="mb-6">
        <h1 className="text-xl sm:text-2xl font-bold text-white">Planos & Assinaturas</h1>
        <p className="text-sm text-slate-400 mt-0.5">Gerencie os planos e limites de cada empresa</p>
      </div>

      {/* Presets */}
      <div className="grid grid-cols-3 gap-3 mb-6">
        {Object.entries(PLANOS_INFO).map(([key, info]) => (
          <div key={key} className={`bg-slate-900 border border-slate-800 rounded-xl p-4 text-center`}>
            <div className={`w-10 h-10 rounded-xl ${info.bg} flex items-center justify-center mx-auto mb-2`}>
              <Crown className={`w-5 h-5 ${info.cor}`} />
            </div>
            <p className={`text-sm font-bold ${info.cor}`}>{info.nome}</p>
            <p className="text-xs text-slate-500 mt-1">{info.creditos} créditos IA</p>
            <p className="text-xs text-slate-500">{info.usuarios} usuários</p>
          </div>
        ))}
      </div>

      <div className="space-y-3">
        {planos.map(plano => {
          const owner = usuarios.find(u => u.id === plano.empresa_id);
          const info = PLANOS_INFO[plano.plano] || {};
          const isEditing = editing === plano.id;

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
                <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${info.bg} ${info.cor}`}>
                  {info.nome}
                </span>
              </div>

              {isEditing ? (
                <div className="space-y-4">
                  <div className="flex gap-2">
                    {Object.entries(PLANOS_INFO).map(([key, p]) => (
                      <button
                        key={key}
                        onClick={() => applyPreset(key)}
                        className={`flex-1 px-3 py-2 rounded-lg text-xs font-medium border transition-colors ${
                          form.plano === key
                            ? `${p.bg} ${p.cor} border-current`
                            : 'border-slate-700 text-slate-400 hover:bg-slate-800'
                        }`}
                      >
                        {p.nome}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs text-slate-400">Créditos IA/mês</label>
                      <input
                        type="number"
                        value={form.creditos_ia_limite ?? 0}
                        onChange={e => setForm({ ...form, creditos_ia_limite: parseInt(e.target.value) || 0 })}
                        className="w-full mt-1 h-9 px-3 rounded-lg bg-slate-800 border border-slate-700 text-sm text-slate-200 focus:outline-none focus:border-indigo-500/50"
                      />
                    </div>
                    <div>
                      <label className="text-xs text-slate-400">Limite de usuários</label>
                      <input
                        type="number"
                        value={form.usuarios_limite ?? 1}
                        onChange={e => setForm({ ...form, usuarios_limite: parseInt(e.target.value) || 1 })}
                        className="w-full mt-1 h-9 px-3 rounded-lg bg-slate-800 border border-slate-700 text-sm text-slate-200 focus:outline-none focus:border-indigo-500/50"
                      />
                    </div>
                    <div>
                      <label className="text-xs text-slate-400">Limite de processos</label>
                      <input
                        type="number"
                        value={form.processos_limite ?? 30}
                        onChange={e => setForm({ ...form, processos_limite: parseInt(e.target.value) || 30 })}
                        className="w-full mt-1 h-9 px-3 rounded-lg bg-slate-800 border border-slate-700 text-sm text-slate-200 focus:outline-none focus:border-indigo-500/50"
                      />
                    </div>
                    <div>
                      <label className="text-xs text-slate-400">Limite de automações</label>
                      <input
                        type="number"
                        value={form.automacoes_limite ?? 0}
                        onChange={e => setForm({ ...form, automacoes_limite: parseInt(e.target.value) || 0 })}
                        className="w-full mt-1 h-9 px-3 rounded-lg bg-slate-800 border border-slate-700 text-sm text-slate-200 focus:outline-none focus:border-indigo-500/50"
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      id={`ativo-${plano.id}`}
                      checked={form.ativo ?? true}
                      onChange={e => setForm({ ...form, ativo: e.target.checked })}
                      className="w-4 h-4 rounded accent-indigo-500"
                    />
                    <label htmlFor={`ativo-${plano.id}`} className="text-xs text-slate-400">Empresa ativa</label>
                  </div>

                  <div className="flex gap-2">
                    <button
                      onClick={() => save(plano.id)}
                      disabled={updateMutation.isPending}
                      className="flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-500 hover:bg-indigo-600 text-white text-sm font-medium transition-colors"
                    >
                      <Save className="w-4 h-4" /> Salvar
                    </button>
                    <button
                      onClick={() => setEditing(null)}
                      className="px-4 py-2 rounded-lg border border-slate-700 text-slate-300 hover:bg-slate-800 text-sm font-medium"
                    >
                      Cancelar
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-4 text-xs">
                  <span className="text-slate-400">IA: <span className="text-slate-200 font-medium">{plano.creditos_ia_limite ?? 0} cr/mês</span></span>
                  <span className="text-slate-400">Usuários: <span className="text-slate-200 font-medium">{plano.usuarios_limite === -1 ? '∞' : plano.usuarios_limite}</span></span>
                  <span className="text-slate-400">Processos: <span className="text-slate-200 font-medium">{plano.processos_limite === -1 ? '∞' : plano.processos_limite}</span></span>
                  <span className="text-slate-400">Automações: <span className="text-slate-200 font-medium">{plano.automacoes_limite ?? 0}/mês</span></span>
                  <span className={`px-2 py-0.5 rounded-full ${plano.ativo ? 'bg-emerald-500/10 text-emerald-400' : 'bg-red-500/10 text-red-400'}`}>
                    {plano.ativo ? 'Ativa' : 'Suspensa'}
                  </span>
                  <button
                    onClick={() => startEdit(plano)}
                    className="ml-auto px-3 py-1.5 rounded-lg border border-slate-700 text-slate-300 hover:bg-slate-800 text-xs font-medium"
                  >
                    Editar
                  </button>
                </div>
              )}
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
    </div>
  );
}