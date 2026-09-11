import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useSearchParams, Link } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { ArrowLeft, Shield, Clock, CheckCircle, AlertCircle, FileText, DollarSign, Car, MessageCircle, Phone, Mail, MapPin, XCircle, Paperclip, Upload, PenLine, Download, BellRing, BellOff } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { toast } from 'sonner';
import PortalProcessoDetalhe from '@/components/portal/PortalProcessoDetalhe';
import PortalAgendamentos from '@/components/portal/PortalAgendamentos';

const STATUS_LABELS_PORTAL = {
  aguardando_docs: 'Aguardando Documentos',
  em_andamento: 'Em Andamento',
  aguardando_taxas: 'Aguardando Taxas',
  finalizado: 'Finalizado',
  cancelado: 'Cancelado',
};

const TIPOS_PERMITIDOS = 'application/pdf,image/jpeg,image/jpg,image/png';
const TAMANHO_MAXIMO = 10 * 1024 * 1024;

export default function PortalConsulta() {
  const { codigo } = useParams();
  const [searchParams] = useSearchParams();
  const cpfParam = searchParams.get('cpf');

  const [empresa, setEmpresa] = useState(null);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState('');
  const [cliente, setCliente] = useState(null);
  const [processos, setProcessos] = useState([]);
  const [notificacoes, setNotificacoes] = useState([]);
  const [selectedProcessoId, setSelectedProcessoId] = useState(null);

  const [cpfState, setCpfState] = useState(cpfParam || '');
  const [needCpf, setNeedCpf] = useState(!cpfParam);
  const [notifPerm, setNotifPerm] = useState(typeof Notification !== 'undefined' ? Notification.permission : 'denied');
  const swRef = useRef(null);

  useEffect(() => { if (!needCpf) carregarDados(); }, [codigo, needCpf]);

  // Registrar service worker para notificações em segundo plano
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('/sw.js').then((reg) => {
      swRef.current = reg;
    }).catch(() => { /* silent */ });
  }, []);

  const lastStatusesRef = useRef({});
  const pollIntervalRef = useRef(null);

  const showStatusNotification = useCallback((proc, oldStatus) => {
    const statusLabel = STATUS_LABELS_PORTAL[proc.status] || proc.status;
    const numProc = proc.numero || proc.id.slice(-6).toUpperCase();
    const title = '📊 Atualização no seu processo';
    const body = `Processo #${numProc}: ${oldStatus ? STATUS_LABELS_PORTAL[oldStatus] + ' → ' : ''}${statusLabel}`;

    toast.success(title, { description: body, duration: 8000, icon: <BellRing className="w-4 h-4" /> });

    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;

    const options = {
      body,
      icon: '/favicon.ico',
      badge: '/favicon.ico',
      tag: 'proc_' + proc.id,
      renotify: true,
      vibrate: [200, 100, 200],
      data: { url: window.location.href },
    };

    try {
      if (swRef.current) {
        swRef.current.showNotification(title, options);
      } else {
        const n = new Notification(title, options);
        n.onclick = () => { window.focus(); n.close(); };
        setTimeout(() => n.close(), 10000);
      }
    } catch (e) { /* silent */ }
  }, []);

  const ativarNotificacoes = useCallback(async () => {
    if (typeof Notification === 'undefined') {
      toast.error('Seu navegador não suporta notificações.');
      return;
    }
    const perm = await Notification.requestPermission();
    setNotifPerm(perm);
    if (perm === 'granted') {
      toast.success('Notificações ativadas!', { description: 'Você será avisado sempre que o status mudar.', duration: 5000, icon: <BellRing className="w-4 h-4" /> });
      if (swRef.current) {
        swRef.current.showNotification('✅ Notificações ativadas', {
          body: 'Você receberá alertas sobre atualizações dos seus processos.',
          icon: '/favicon.ico',
          tag: 'notif_ativada',
        });
      }
    } else {
      toast.error('Notificações bloqueadas. Altere nas configurações do navegador.');
    }
  }, []);

  async function carregarDados() {
    setLoading(true);
    setErro('');
    try {
      const res = await base44.functions.invoke('portalConsulta', {
        portal_token: codigo,
        cpf: cpfState.replace(/\D/g, ''),
      });

      if (res.data?.error) { setErro(res.data.error); setLoading(false); return; }

      const data = res.data;
      setCliente(data.cliente);
      setProcessos(data.processos || []);
      setNotificacoes(data.notificacoes || []);
      setEmpresa(data.empresa);

      // Inicializar referência de status na primeira carga
      (data.processos || []).forEach(p => {
        if (!lastStatusesRef.current[p.id]) {
          lastStatusesRef.current[p.id] = p.status;
        }
      });

      if (data.processos?.length > 0 && !selectedProcessoId) {
        setSelectedProcessoId(data.processos[0].id);
      }
    } catch (e) {
      const errorMsg = e?.response?.data?.error || e?.data?.error || e?.message || 'Erro ao carregar dados.';
      setErro(errorMsg);
    } finally {
      setLoading(false);
    }
  }

  const processoSelecionado = processos.find(p => p.id === selectedProcessoId);
  const whatsappNumero = (empresa?.whatsapp_numero || empresa?.telefone || '').replace(/\D/g, '');
  const ultimaNotificacao = notificacoes[0];

  // Polling para detectar mudanças de status em tempo real (página pública, sem auth)
  useEffect(() => {
    if (!cliente || processos.length === 0) return;

    const checkUpdates = async () => {
      try {
        const res = await base44.functions.invoke('portalConsulta', {
          portal_token: codigo,
          cpf: cpfState.replace(/\D/g, ''),
        });
        if (res.data?.error || !res.data?.processos) return;

        const novosProcessos = res.data.processos;
        let houveMudanca = false;

        novosProcessos.forEach(np => {
          const statusAntigo = lastStatusesRef.current[np.id];
          if (statusAntigo && statusAntigo !== np.status) {
            showStatusNotification(np, statusAntigo);
            houveMudanca = true;
          }
          lastStatusesRef.current[np.id] = np.status;
        });

        if (houveMudanca) {
          setProcessos(novosProcessos);
          setNotificacoes(res.data.notificacoes || []);
        }
      } catch (e) { /* silent */ }
    };

    pollIntervalRef.current = setInterval(checkUpdates, 10000);
    return () => { if (pollIntervalRef.current) clearInterval(pollIntervalRef.current); };
  }, [cliente, codigo, cpfState, showStatusNotification]);

  // CPF gate
  if (needCpf) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 flex items-center justify-center px-4">
        <div className="text-center max-w-sm w-full">
          <div className="w-16 h-16 rounded-2xl bg-blue-500/10 flex items-center justify-center mx-auto mb-4">
            <Shield className="w-8 h-8 text-blue-400" />
          </div>
          <h2 className="text-white text-lg font-bold mb-2">Validação de Acesso</h2>
          <p className="text-slate-400 text-sm mb-6">Informe seu CPF para acessar seu portal.</p>
          <form onSubmit={(e) => { e.preventDefault(); if (cpfState.replace(/\D/g, '').length === 11) setNeedCpf(false); }} className="space-y-3">
            <input
              className="w-full h-12 text-base border border-white/10 rounded-lg px-4 bg-white/5 text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="000.000.000-00"
              value={cpfState}
              onChange={(e) => {
                const nums = e.target.value.replace(/\D/g, '').slice(0, 11);
                let f = nums;
                if (nums.length > 3) f = `${nums.slice(0, 3)}.${nums.slice(3)}`;
                if (nums.length > 6) f = `${nums.slice(0, 3)}.${nums.slice(3, 6)}.${nums.slice(6)}`;
                if (nums.length > 9) f = `${nums.slice(0, 3)}.${nums.slice(3, 6)}.${nums.slice(6, 9)}-${nums.slice(9)}`;
                setCpfState(f);
              }}
            />
            <button type="submit" className="w-full h-12 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-medium transition-colors disabled:opacity-50" disabled={cpfState.replace(/\D/g, '').length !== 11}>
              Acessar Portal
            </button>
          </form>
          {erro && <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-3 text-red-400 text-sm mt-3">{erro}</div>}
          <Link to="/portal" className="inline-flex items-center gap-2 text-blue-400 hover:text-blue-300 text-sm mt-4">
            <ArrowLeft className="w-4 h-4" /> Voltar
          </Link>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 flex items-center justify-center">
        <div className="text-center">
          <div className="w-10 h-10 border-4 border-blue-500/20 border-t-blue-500 rounded-full animate-spin mx-auto mb-4" />
          <p className="text-slate-400 text-sm">Carregando seu portal...</p>
        </div>
      </div>
    );
  }

  if (erro) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 flex items-center justify-center px-4">
        <div className="text-center max-w-sm">
          <div className="w-16 h-16 rounded-2xl bg-red-500/10 flex items-center justify-center mx-auto mb-4">
            <AlertCircle className="w-8 h-8 text-red-400" />
          </div>
          <h2 className="text-white text-lg font-bold mb-2">Não foi possível acessar</h2>
          <p className="text-slate-400 text-sm mb-6">{erro}</p>
          <Link to="/portal" className="inline-flex items-center gap-2 text-blue-400 hover:text-blue-300 text-sm">
            <ArrowLeft className="w-4 h-4" /> Voltar
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900">
      {/* Header */}
      <header className="border-b border-white/10 sticky top-0 z-10 bg-slate-900/80 backdrop-blur-sm">
        <div className="max-w-3xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link to="/portal" className="text-slate-400 hover:text-white transition-colors">
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div className="flex items-center gap-2">
              {empresa?.logo_url ? (
                <img src={empresa.logo_url} alt="" className="h-8 w-8 rounded-lg object-cover" />
              ) : (
                <div className="h-8 w-8 rounded-lg bg-blue-600 flex items-center justify-center">
                  <Shield className="w-4 h-4 text-white" />
                </div>
              )}
              <span className="text-white font-semibold text-sm hidden sm:inline">{empresa?.nome_empresa || 'Portal'}</span>
            </div>
          </div>
          {whatsappNumero && (
            <a href={`https://wa.me/${whatsappNumero}`} target="_blank" rel="noopener noreferrer"
              className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-green-600 hover:bg-green-500 text-white text-sm font-medium transition-colors">
              <MessageCircle className="w-4 h-4" />
              <span className="hidden sm:inline">Falar com despachante</span>
              <span className="sm:hidden">WhatsApp</span>
            </a>
          )}
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-6 space-y-6">
        {/* Welcome Banner */}
        <div className="rounded-xl p-5 bg-blue-500/10 border border-blue-500/20">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-400 uppercase tracking-wide mb-1">Bem-vindo(a)</p>
              <h1 className="text-xl sm:text-2xl font-bold text-white truncate">{cliente?.nome || 'Cliente'}</h1>
              <p className="text-sm text-slate-300 mt-1">{processos.length} processo(s) em acompanhamento</p>
            </div>
            {notifPerm !== 'granted' && (
              <button
                onClick={ativarNotificacoes}
                className="flex-shrink-0 flex items-center gap-2 px-3 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium transition-colors"
              >
                <BellRing className="w-4 h-4" />
                <span className="hidden sm:inline">Ativar notificações</span>
                <span className="sm:hidden">Ativar</span>
              </button>
            )}
            {notifPerm === 'granted' && (
              <div className="flex-shrink-0 flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 text-xs font-medium">
                <BellRing className="w-4 h-4" />
                <span className="hidden sm:inline">Notificações ativas</span>
                <span className="sm:hidden">Ativo</span>
              </div>
            )}
          </div>
        </div>

        {/* Process Selector */}
        {processos.length > 1 && (
          <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-thin -mx-1 px-1">
            {processos.map(p => (
              <button
                key={p.id}
                onClick={() => setSelectedProcessoId(p.id)}
                className={`flex-shrink-0 px-4 py-2.5 rounded-xl border text-left transition-all ${
                  selectedProcessoId === p.id
                    ? 'bg-blue-600 border-blue-500 text-white'
                    : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                }`}
              >
                <p className="text-xs font-semibold">{p.numero}</p>
                <p className="text-[10px] opacity-70 truncate max-w-28">{p.tipo_servico?.nome || 'Serviço'}</p>
              </button>
            ))}
          </div>
        )}

        {/* Processo Details */}
        {processoSelecionado ? (
          <PortalProcessoDetalhe
            processo={processoSelecionado}
            portalToken={codigo}
            onReload={carregarDados}
            whatsappNumero={whatsappNumero}
          />
        ) : (
          <div className="bg-white/5 rounded-xl border border-white/10 p-8 text-center">
            <FileText className="w-10 h-10 text-slate-500 mx-auto mb-3" />
            <p className="text-slate-400 text-sm">Nenhum processo encontrado.</p>
          </div>
        )}

        {/* Agendamentos */}
        <PortalAgendamentos portalToken={codigo} cpf={cpfState.replace(/\D/g, '')} />

        {/* Última Comunicação */}
        {ultimaNotificacao && (
          <div className="bg-white/5 rounded-xl border border-white/10 p-5">
            <h3 className="text-white font-semibold text-sm mb-4 flex items-center gap-2">
              <MessageCircle className="w-4 h-4 text-blue-400" /> Última Comunicação
            </h3>
            <div className="p-3 rounded-lg bg-blue-500/5 border border-blue-500/10">
              <div className="flex items-center justify-between mb-1">
                <p className="text-xs text-slate-400">{ultimaNotificacao.data_envio ? format(parseISO(ultimaNotificacao.data_envio), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR }) : ''}</p>
              </div>
              <p className="text-sm text-slate-300">{ultimaNotificacao.mensagem_enviada?.length > 200 ? ultimaNotificacao.mensagem_enviada.slice(0, 200) + '...' : ultimaNotificacao.mensagem_enviada}</p>
            </div>
          </div>
        )}

        {/* Contato */}
        <div className="bg-white/5 rounded-xl border border-white/10 p-5 text-center">
          <p className="text-slate-400 text-sm mb-4">Precisa de ajuda? Fale diretamente com seu despachante.</p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            {whatsappNumero && (
              <a href={`https://wa.me/${whatsappNumero}`} target="_blank" rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-green-600 hover:bg-green-500 text-white font-semibold transition-colors">
                <MessageCircle className="w-5 h-5" /> Falar com meu despachante
              </a>
            )}
            {empresa?.telefone && (
              <a href={`tel:${empresa.telefone.replace(/\D/g, '')}`}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold transition-colors">
                <Phone className="w-5 h-5" /> Ligar
              </a>
            )}
          </div>
        </div>

        {/* Empresa Info */}
        {empresa && (
          <div className="bg-white/5 rounded-xl border border-white/10 p-5">
            <div className="flex flex-col sm:flex-row items-center gap-3 text-center sm:text-left">
              {empresa.logo_url ? (
                <img src={empresa.logo_url} alt="" className="h-12 w-12 rounded-xl object-cover" />
              ) : (
                <div className="h-12 w-12 rounded-xl bg-blue-600 flex items-center justify-center flex-shrink-0">
                  <Shield className="w-6 h-6 text-white" />
                </div>
              )}
              <div>
                <p className="text-white font-semibold">{empresa.nome_empresa || 'Despachante'}</p>
                <div className="flex flex-wrap justify-center sm:justify-start gap-3 mt-1 text-xs text-slate-400">
                  {empresa.telefone && <span className="flex items-center gap-1"><Phone className="w-3 h-3" /> {empresa.telefone}</span>}
                  {empresa.email && <span className="flex items-center gap-1"><Mail className="w-3 h-3" /> {empresa.email}</span>}
                  {empresa.endereco && <span className="flex items-center gap-1"><MapPin className="w-3 h-3" /> {empresa.endereco}</span>}
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      <footer className="border-t border-white/5 py-4 text-center text-xs text-slate-600 mt-8">
        <Link to="/portal" className="hover:text-slate-400 transition-colors">Nova consulta</Link>
        {empresa?.nome_empresa && <span className="mx-2">—</span>}
        {empresa?.nome_empresa && <span>{empresa.nome_empresa}</span>}
      </footer>
    </div>
  );
}