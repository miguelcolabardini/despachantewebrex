import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { format, parseISO, isToday, isTomorrow } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { CalendarClock, CalendarPlus, Plus, X, RefreshCw, CheckCircle2 } from 'lucide-react';
import { toast } from 'sonner';

const TIPOS_PORTAL = {
  reuniao: 'Reunião',
  entrega: 'Entrega',
  vistoria: 'Vistoria',
  prazo: 'Prazo',
  outro: 'Outro',
};

export default function PortalAgendamentos({ portalToken, cpf }) {
  const qc = useQueryClient();
  const [aba, setAba] = useState('proximos');
  const [criando, setCriando] = useState(false);
  const [form, setForm] = useState({ titulo: '', tipo: 'reuniao', data_hora: '' });
  const [reagendando, setReagendando] = useState(null);
  const [novaData, setNovaData] = useState('');
  const [enviando, setEnviando] = useState(false);

  const agora = new Date();

  const { data: agendamentos = [], isLoading } = useQuery({
    queryKey: ['portalAgendamentos', portalToken],
    queryFn: async () => {
      const res = await base44.functions.invoke('portalAgendamentos', { portal_token: portalToken, cpf, action: 'listar' });
      if (res.data?.error) throw new Error(res.data.error);
      return res.data.agendamentos || [];
    },
  });

  async function chamar(payload) {
    const res = await base44.functions.invoke('portalAgendamentos', { portal_token: portalToken, cpf, ...payload });
    if (res.data?.error) throw new Error(res.data.error);
    return res.data;
  }

  async function criar(e) {
    e.preventDefault();
    if (!form.titulo || !form.data_hora) return;
    setEnviando(true);
    try {
      await chamar({ action: 'criar', ...form });
      toast.success('Agendamento solicitado com sucesso!');
      setCriando(false);
      setForm({ titulo: '', tipo: 'reuniao', data_hora: '' });
      qc.invalidateQueries({ queryKey: ['portalAgendamentos'] });
    } catch (err) {
      toast.error(err.message || 'Erro ao criar agendamento.');
    } finally {
      setEnviando(false);
    }
  }

  async function remarcar(e) {
    e.preventDefault();
    if (!novaData) return;
    setEnviando(true);
    try {
      await chamar({ action: 'remarcar', agendamento_id: reagendando.id, nova_data_hora: novaData });
      toast.success('Agendamento remarcado com sucesso!');
      setReagendando(null);
      setNovaData('');
      qc.invalidateQueries({ queryKey: ['portalAgendamentos'] });
    } catch (err) {
      toast.error(err.message || 'Erro ao remarcar agendamento.');
    } finally {
      setEnviando(false);
    }
  }

  function getDataLabel(dataHora) {
    if (!dataHora) return '—';
    const d = parseISO(dataHora);
    if (isToday(d)) return `Hoje, ${format(d, 'HH:mm')}`;
    if (isTomorrow(d)) return `Amanhã, ${format(d, 'HH:mm')}`;
    return format(d, "dd/MM/yyyy 'às' HH:mm", { locale: ptBR });
  }

  const proximos = agendamentos.filter(a => !a.concluido && a.data_hora && parseISO(a.data_hora) >= agora);
  const anteriores = agendamentos.filter(a => a.concluido || !a.data_hora || parseISO(a.data_hora) < agora);
  const lista = aba === 'proximos' ? proximos : anteriores;

  return (
    <div className="bg-white/5 rounded-xl border border-white/10 p-5">
      <div className="flex items-center justify-between gap-3 mb-4">
        <h3 className="text-white font-semibold text-sm flex items-center gap-2">
          <CalendarClock className="w-4 h-4 text-blue-400" /> Meus Agendamentos
        </h3>
        <button
          onClick={() => setCriando(true)}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-green-600 hover:bg-green-500 text-white text-xs font-medium transition-colors"
        >
          <Plus className="w-3.5 h-3.5" /> Solicitar
        </button>
      </div>

      {/* Abas */}
      <div className="flex gap-2 mb-4">
        {[
          { v: 'proximos', l: 'Próximos', n: proximos.length },
          { v: 'anteriores', l: 'Anteriores', n: anteriores.length },
        ].map(t => (
          <button
            key={t.v}
            onClick={() => setAba(t.v)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
              aba === t.v ? 'bg-blue-600 text-white' : 'bg-white/5 text-slate-400 hover:bg-white/10'
            }`}
          >
            {t.l} <span className="opacity-70">({t.n})</span>
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="space-y-2">{[...Array(2)].map((_, i) => <div key={i} className="h-14 bg-white/5 animate-pulse rounded-lg" />)}</div>
      ) : lista.length === 0 ? (
        <div className="text-center py-6">
          <CalendarPlus className="w-8 h-8 text-slate-600 mx-auto mb-2" />
          <p className="text-slate-500 text-sm">{aba === 'proximos' ? 'Nenhum agendamento futuro. Toque em "Solicitar" para criar.' : 'Nenhum agendamento anterior.'}</p>
        </div>
      ) : (
        <div className="space-y-2">
          {lista.map(a => (
            <div key={a.id} className={`flex items-center gap-3 p-3.5 rounded-lg border ${
              a.concluido ? 'bg-white/[0.02] border-white/5 opacity-60' : 'bg-blue-500/5 border-blue-500/10'
            }`}>
              <CheckCircle2 className={`w-5 h-5 flex-shrink-0 ${a.concluido ? 'text-green-500' : 'text-slate-600'}`} />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="text-sm font-medium text-white truncate">{a.titulo}</p>
                  <span className="text-[10px] px-2 py-0.5 rounded-full font-medium bg-blue-500/10 text-blue-300">{TIPOS_PORTAL[a.tipo] || 'Outro'}</span>
                </div>
                <p className="text-xs text-slate-400 mt-0.5">{getDataLabel(a.data_hora)}</p>
              </div>
              {aba === 'proximos' && !a.concluido && (
                <button
                  onClick={() => { setReagendando(a); setNovaData(a.data_hora ? a.data_hora.slice(0, 16) : ''); }}
                  className="flex-shrink-0 flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 text-xs font-medium transition-colors"
                >
                  <RefreshCw className="w-3 h-3" /> Remarcar
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Dialog: Criar */}
      {criando && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center px-4" onClick={() => setCriando(false)}>
          <div className="bg-slate-800 rounded-2xl border border-white/10 w-full max-w-md p-5" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h4 className="text-white font-semibold text-sm">Solicitar Agendamento</h4>
              <button onClick={() => setCriando(false)} className="text-slate-400 hover:text-white"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={criar} className="space-y-3">
              <div>
                <label className="text-xs text-slate-400 block mb-1">Título *</label>
                <input
                  className="w-full h-10 text-sm border border-white/10 rounded-lg px-3 bg-white/5 text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="Ex: Entrega de documentos"
                  value={form.titulo}
                  onChange={e => setForm({ ...form, titulo: e.target.value })}
                  required
                />
              </div>
              <div>
                <label className="text-xs text-slate-400 block mb-1">Tipo</label>
                <select
                  className="w-full h-10 text-sm border border-white/10 rounded-lg px-3 bg-white/5 text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  value={form.tipo}
                  onChange={e => setForm({ ...form, tipo: e.target.value })}
                >
                  {Object.entries(TIPOS_PORTAL).map(([v, l]) => <option key={v} value={v} className="bg-slate-800">{l}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs text-slate-400 block mb-1">Data e Hora *</label>
                <input
                  type="datetime-local"
                  className="w-full h-10 text-sm border border-white/10 rounded-lg px-3 bg-white/5 text-white focus:outline-none focus:ring-2 focus:ring-blue-500 [color-scheme:dark]"
                  value={form.data_hora}
                  onChange={e => setForm({ ...form, data_hora: e.target.value })}
                  required
                />
              </div>
              <button
                type="submit"
                className="w-full h-11 rounded-lg bg-green-600 hover:bg-green-500 text-white font-semibold text-sm transition-colors disabled:opacity-50"
                disabled={enviando}
              >
                {enviando ? 'Enviando...' : 'Confirmar Agendamento'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Dialog: Remarcar */}
      {reagendando && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center px-4" onClick={() => setReagendando(null)}>
          <div className="bg-slate-800 rounded-2xl border border-white/10 w-full max-w-md p-5" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h4 className="text-white font-semibold text-sm">Remarcar</h4>
              <button onClick={() => setReagendando(null)} className="text-slate-400 hover:text-white"><X className="w-4 h-4" /></button>
            </div>
            <p className="text-xs text-slate-400 mb-3">
              <span className="text-white font-medium">{reagendando.titulo}</span> — atualmente em {getDataLabel(reagendando.data_hora)}
            </p>
            <form onSubmit={remarcar} className="space-y-3">
              <div>
                <label className="text-xs text-slate-400 block mb-1">Nova Data e Hora *</label>
                <input
                  type="datetime-local"
                  className="w-full h-10 text-sm border border-white/10 rounded-lg px-3 bg-white/5 text-white focus:outline-none focus:ring-2 focus:ring-blue-500 [color-scheme:dark]"
                  value={novaData}
                  onChange={e => setNovaData(e.target.value)}
                  required
                />
              </div>
              <button
                type="submit"
                className="w-full h-11 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold text-sm transition-colors disabled:opacity-50"
                disabled={enviando}
              >
                {enviando ? 'Salvando...' : 'Confirmar Remarcação'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}