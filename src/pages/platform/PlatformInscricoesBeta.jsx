import { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import { CheckCircle2, XCircle, Clock, Send, Loader2, Inbox, AlertTriangle, Copy, X } from 'lucide-react';
import { toast } from 'sonner';
import { safeFormat } from '@/utils/platformData';

const statusConfig = {
  pendente: { label: 'Pendente', color: 'text-amber-400 bg-amber-500/10', icon: Clock },
  aprovado: { label: 'Aprovado — e-mail não enviado', color: 'text-orange-400 bg-orange-500/10', icon: AlertTriangle },
  convite_enviado: { label: 'Convite enviado', color: 'text-emerald-400 bg-emerald-500/10', icon: CheckCircle2 },
  rejeitado: { label: 'Rejeitado', color: 'text-red-400 bg-red-500/10', icon: XCircle },
};

export default function PlatformInscricoesBeta() {
  const queryClient = useQueryClient();
  const [actionLoading, setActionLoading] = useState(null);
  const [rejeitandoId, setRejeitandoId] = useState(null);
  const [motivo, setMotivo] = useState('');
  const [avisoEmail, setAvisoEmail] = useState(null);

  const { data: inscricoes = [], isLoading } = useQuery({
    queryKey: ['inscricoes_beta'],
    queryFn: async () => {
      const res = await base44.functions.invoke('gerenciarConviteBeta', { action: 'listar_inscricoes' });
      return res.data?.inscricoes || [];
    },
  });

  const handleAprovar = async (id) => {
    setActionLoading(id + '_aprovar');
    try {
      const res = await base44.functions.invoke('gerenciarConviteBeta', { action: 'aprovar_inscricao', inscricao_id: id });
      if (res.data?.email_enviado === false) {
        const token = res.data?.token;
        setAvisoEmail({
          erro: res.data?.erro_email || '',
          link: `${window.location.origin}/convite/${token}`
        });
        toast.error('Convite criado, mas o e-mail falhou ao enviar');
      } else {
        setAvisoEmail(null);
        toast.success('Convite Premium de 7 dias enviado por e-mail');
      }
      queryClient.invalidateQueries({ queryKey: ['inscricoes_beta'] });
    } catch (err) {
      toast.error(err.response?.data?.error || 'Erro ao aprovar inscrição');
    } finally {
      setActionLoading(null);
    }
  };

  const copiarLinkConvite = async () => {
    try {
      await navigator.clipboard.writeText(avisoEmail.link);
      toast.success('Link do convite copiado');
    } catch {
      toast.error('Não foi possível copiar o link');
    }
  };

  const handleRejeitar = async (id) => {
    if (!motivo.trim()) {
      toast.error('Informe o motivo da rejeição');
      return;
    }
    setActionLoading(id + '_rejeitar');
    try {
      await base44.functions.invoke('gerenciarConviteBeta', { action: 'rejeitar_inscricao', inscricao_id: id, motivo: motivo.trim() });
      toast.success('Inscrição rejeitada');
      setRejeitandoId(null);
      setMotivo('');
      queryClient.invalidateQueries({ queryKey: ['inscricoes_beta'] });
    } catch (err) {
      toast.error(err.response?.data?.error || 'Erro ao rejeitar inscrição');
    } finally {
      setActionLoading(null);
    }
  };

  const stats = {
    pendentes: inscricoes.filter(i => i.status === 'pendente').length,
    aprovadas: inscricoes.filter(i => i.status === 'convite_enviado' || i.status === 'aprovado').length,
    rejeitadas: inscricoes.filter(i => i.status === 'rejeitado').length,
  };

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto">
      <div className="mb-6">
        <h1 className="text-xl sm:text-2xl font-bold text-white">Inscrições de Acesso Antecipado</h1>
        <p className="text-sm text-slate-400 mt-0.5">Aprove ou rejeite as inscrições vindas da landing page e envie convites Premium de 7 dias</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-6">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500 uppercase tracking-wide">Pendentes</p>
          <p className="text-2xl font-bold text-amber-400 mt-1">{stats.pendentes}</p>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500 uppercase tracking-wide">Aprovadas</p>
          <p className="text-2xl font-bold text-emerald-400 mt-1">{stats.aprovadas}</p>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500 uppercase tracking-wide">Rejeitadas</p>
          <p className="text-2xl font-bold text-red-400 mt-1">{stats.rejeitadas}</p>
        </div>
      </div>

      {/* Aviso de falha no envio do e-mail do convite */}
      {avisoEmail && (
        <div className="mb-6 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-400 flex-shrink-0 mt-0.5" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-amber-300">Convite criado, mas o e-mail falhou ao enviar</p>
              <p className="text-xs text-slate-400 mt-1">
                Copie o link abaixo e envie manualmente (WhatsApp, e-mail pessoal, etc.)
              </p>
              {avisoEmail.erro && (
                <p className="text-xs text-slate-500 mt-1 truncate">Erro do envio: {avisoEmail.erro}</p>
              )}
              <div className="mt-3 flex items-center gap-2">
                <code className="text-xs bg-slate-900 border border-slate-700 rounded px-2 py-1.5 truncate flex-1 min-w-0">
                  {avisoEmail.link}
                </code>
                <Button size="sm" className="bg-amber-600 hover:bg-amber-700 text-white h-8" onClick={copiarLinkConvite}>
                  <Copy className="w-3.5 h-3.5 mr-1" /> Copiar link
                </Button>
              </div>
            </div>
            <Button
              size="sm"
              variant="ghost"
              className="text-slate-500 hover:text-slate-300 h-7 px-2 flex-shrink-0"
              onClick={() => setAvisoEmail(null)}
            >
              <X className="w-4 h-4" />
            </Button>
          </div>
        </div>
      )}

      {/* Lista de inscrições */}
      <Card className="bg-slate-900 border-slate-800 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-800">
          <h3 className="text-sm font-semibold text-white">Inscrições recebidas ({inscricoes.length})</h3>
        </div>
        <div className="divide-y divide-slate-800">
          {isLoading ? (
            <div className="py-12 text-center text-sm text-slate-500">Carregando inscrições...</div>
          ) : inscricoes.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500 flex flex-col items-center gap-2">
              <Inbox className="w-8 h-8 text-slate-700" />
              Nenhuma inscrição recebida ainda.
            </div>
          ) : inscricoes.map(i => {
            const sc = statusConfig[i.status] || statusConfig.pendente;
            const SIcon = sc.icon;
            const tipo = (i.tipo_documento || 'cpf').toUpperCase();
            return (
              <div key={i.id} className="px-5 py-4 hover:bg-slate-800/30">
                <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${sc.color}`}>
                      <SIcon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                        <p className="text-sm font-medium text-white truncate">{i.nome_completo || '—'}</p>
                        <span className={`text-xs px-2 py-0.5 rounded-full ${sc.color}`}>{sc.label}</span>
                      </div>
                      <p className="text-xs text-slate-500 truncate">
                        {i.nome_empresa || '—'} · {i.email || '—'} · {i.telefone || '—'}
                      </p>
                      <p className="text-xs text-slate-600 truncate">
                        {tipo}: {i.documento || '—'} · Recebida em {safeFormat(i.criado_em || i.created_date, 'dd/MM/yyyy')}
                        {i.instagram_usuario && ` · ${i.instagram_usuario}`}
                        {i.status === 'rejeitado' && i.observacoes_admin && ` · Motivo: ${i.observacoes_admin}`}
                      </p>
                    </div>
                  </div>
                  {i.status === 'pendente' && (
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <Button
                        size="sm"
                        className="bg-emerald-600 hover:bg-emerald-700 text-white h-8"
                        disabled={actionLoading === i.id + '_aprovar'}
                        onClick={() => handleAprovar(i.id)}
                      >
                        {actionLoading === i.id + '_aprovar'
                          ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          : <Send className="w-3.5 h-3.5 mr-1" />}
                        Aprovar e enviar convite
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-red-400 hover:text-red-300 h-8"
                        onClick={() => {
                          setRejeitandoId(rejeitandoId === i.id ? null : i.id);
                          setMotivo('');
                        }}
                      >
                        <XCircle className="w-3.5 h-3.5 mr-1" /> Rejeitar
                      </Button>
                    </div>
                  )}
                </div>

                {/* Painel de motivo da rejeição */}
                {rejeitandoId === i.id && (
                  <div className="mt-3 flex flex-col sm:flex-row gap-2 sm:items-center pl-11">
                    <Input
                      value={motivo}
                      onChange={e => setMotivo(e.target.value)}
                      placeholder="Motivo da rejeição (registrado na inscrição)"
                      className="bg-slate-800 border-slate-700 text-white flex-1"
                      autoFocus
                    />
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        className="bg-red-600 hover:bg-red-700 text-white h-9"
                        disabled={actionLoading === i.id + '_rejeitar'}
                        onClick={() => handleRejeitar(i.id)}
                      >
                        {actionLoading === i.id + '_rejeitar' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Confirmar rejeição'}
                      </Button>
                      <Button size="sm" variant="ghost" className="text-slate-400 h-9" onClick={() => { setRejeitandoId(null); setMotivo(''); }}>
                        Cancelar
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}