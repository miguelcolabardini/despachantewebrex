import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { useAuth } from '@/lib/AuthContext';
import { resolveEmpresaId } from '@/utils/tenantHelper';
import PageHeader from '@/components/shared/PageHeader';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { MessageCircle, Send, Search, ExternalLink, Users, Car, FileText, Sparkles, ListFilter } from 'lucide-react';
import { toast } from 'sonner';
import { gerarLinkWhatsApp, replaceVariables } from '@/utils/whatsappHelpers';

const FILTROS = [
  { value: 'todos', label: 'Todos os clientes', icon: Users },
  { value: 'com_processo_ativo', label: 'Com processo ativo', icon: FileText },
  { value: 'com_veiculo', label: 'Com veículo cadastrado', icon: Car },
  { value: 'manual', label: 'Seleção manual', icon: ListFilter },
];

export default function TransmissaoWhatsApp() {
  const qc = useQueryClient();
  const { user } = useAuth();
  const [filtro, setFiltro] = useState('todos');
  const [modeloId, setModeloId] = useState('');
  const [mensagem, setMensagem] = useState('');
  const [search, setSearch] = useState('');
  const [selecionados, setSelecionados] = useState(new Set());
  const [disparando, setDisparando] = useState(false);

  const { data: clientes = [] } = useQuery({
    queryKey: ['clientes'],
    queryFn: () => base44.entities.Cliente.list('-created_date'),
  });
  const { data: modelos = [] } = useQuery({
    queryKey: ['modelos_mensagem'],
    queryFn: () => base44.entities.ModeloMensagem.list('-created_date', 200),
  });
  const { data: processos = [] } = useQuery({
    queryKey: ['processos'],
    queryFn: () => base44.entities.Processo.list('-created_date', 500),
  });
  const { data: veiculos = [] } = useQuery({
    queryKey: ['veiculos'],
    queryFn: () => base44.entities.Veiculo.list('-created_date', 500),
  });

  const modelosAtivos = useMemo(() => modelos.filter(m => m.ativo !== false), [modelos]);

  const clientesComProcessoAtivo = useMemo(() => {
    const ids = new Set();
    processos.forEach(p => p.status !== 'finalizado' && p.status !== 'cancelado' && p.cliente_id && ids.add(p.cliente_id));
    return ids;
  }, [processos]);

  const clientesComVeiculo = useMemo(() => {
    const ids = new Set();
    veiculos.forEach(v => v.cliente_id && ids.add(v.cliente_id));
    return ids;
  }, [veiculos]);

  const clienteVeiculoMap = useMemo(() => {
    const m = {};
    veiculos.forEach(v => { if (v.cliente_id && !m[v.cliente_id]) m[v.cliente_id] = v; });
    return m;
  }, [veiculos]);

  const clientesFiltrados = useMemo(() => {
    let list = clientes.filter(c => c.telefone); // só com telefone
    if (filtro === 'com_processo_ativo') list = list.filter(c => clientesComProcessoAtivo.has(c.id));
    else if (filtro === 'com_veiculo') list = list.filter(c => clientesComVeiculo.has(c.id));
    if (search) {
      list = list.filter(c =>
        c.nome?.toLowerCase().includes(search.toLowerCase()) ||
        c.telefone?.includes(search)
      );
    }
    return list;
  }, [clientes, filtro, clientesComProcessoAtivo, clientesComVeiculo, search]);

  // Destinatários finais conforme filtro
  const destinatarios = useMemo(() => {
    if (filtro === 'manual') return clientesFiltrados.filter(c => selecionados.has(c.id));
    return clientesFiltrados;
  }, [filtro, clientesFiltrados, selecionados]);

  function aplicarModelo(id) {
    setModeloId(id);
    const m = modelosAtivos.find(x => x.id === id);
    if (m) setMensagem(m.mensagem);
  }

  function gerarMensagemPara(cliente) {
    const veic = clienteVeiculoMap[cliente.id];
    return replaceVariables(mensagem, {
      nome_cliente: cliente.nome,
      telefone: cliente.telefone,
      placa: veic?.placa || '',
      veiculo: veic ? `${veic.marca || ''} ${veic.modelo || ''}`.trim() : '',
      despachante: 'DespachanteWebrex',
      data_atual: new Date().toLocaleDateString('pt-BR'),
    });
  }

  function linkPara(cliente) {
    return gerarLinkWhatsApp(cliente.telefone, gerarMensagemPara(cliente));
  }

  const saveHistoricoMutation = useMutation({
    mutationFn: (data) => base44.entities.HistoricoNotificacao.create(data),
  });

  async function dispararTodos() {
    if (destinatarios.length === 0) return;
    if (!mensagem.trim()) { toast.error('Defina uma mensagem primeiro.'); return; }
    setDisparando(true);
    const modelo = modelosAtivos.find(m => m.id === modeloId);
    let count = 0;
    for (const c of destinatarios) {
      const link = linkPara(c);
      window.open(link, '_blank');
      saveHistoricoMutation.mutate({
        cliente_id: c.id,
        processo_id: '',
        gatilho: 'transmissao_manual',
        modelo_id: modelo?.id || '',
        mensagem_enviada: gerarMensagemPara(c),
        modo_envio: 'manual',
        status_envio: 'enviado',
        data_envio: new Date().toISOString(),
        enviado_por: user?.full_name || 'Despachante',
        empresa_id: resolveEmpresaId(user),
      });
      count++;
      // pequeno delay para respeitar bloqueador de pop-up
      await new Promise(r => setTimeout(r, 600));
    }
    setDisparando(false);
    qc.invalidateQueries(['historico_notificacao']);
    toast.success(`${count} link(s) aberto(s) no WhatsApp. Registros salvos no histórico.`);
  }

  function toggleSelecionado(id) {
    setSelecionados(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }

  function selecionarTodos() {
    setSelecionados(new Set(clientesFiltrados.map(c => c.id)));
  }

  const stats = {
    total: clientes.length,
    comTelefone: clientes.filter(c => c.telefone).length,
    destinatarios: destinatarios.length,
  };

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <PageHeader
        title="Transmissão no WhatsApp"
        subtitle="Dispare mensagens em massa via wa.me — sem API paga, sem crédito de integração."
      />

      {/* Card: mensagem */}
      <div className="bg-card rounded-xl border border-border p-5 shadow-sm mb-5">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <Label>Modelo de mensagem</Label>
            <Select value={modeloId} onValueChange={aplicarModelo}>
              <SelectTrigger className="mt-1"><SelectValue placeholder="Escolha um modelo ou escreva livre" /></SelectTrigger>
              <SelectContent>
                {modelosAtivos.map(m => <SelectItem key={m.id} value={m.id}>{m.nome}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Filtro de destinatários</Label>
            <Select value={filtro} onValueChange={setFiltro}>
              <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
              <SelectContent>
                {FILTROS.map(f => <SelectItem key={f.value} value={f.value}>{f.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="mt-4">
          <Label>Mensagem (use {`{nome_cliente}`}, {`{placa}`}, {`{veiculo}`}, {`{data_atual}`})</Label>
          <Textarea
            value={mensagem}
            onChange={e => setMensagem(e.target.value)}
            className="mt-1 h-32 resize-none"
            placeholder="Olá {nome_cliente}! Lembramos que o vencimento do IPVA do seu veículo {placa} está próximo..."
          />
          <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
            <Sparkles className="w-3 h-3" /> {mensagem.length} caracteres · A mensagem é personalizada por cliente na geração do link.
          </p>
        </div>
      </div>

      {/* Stats + ações */}
      <div className="flex items-center gap-3 mb-4 flex-wrap">
        <div className="text-sm text-muted-foreground">
          <span className="font-semibold text-foreground">{stats.destinatarios}</span> destinatários ·
          <span className="ml-1">{stats.comTelefone}</span> com telefone
        </div>
        <div className="flex-1" />
        <Button onClick={dispararTodos} disabled={disparando || destinatarios.length === 0 || !mensagem.trim()}
          className="gap-2 bg-green-600 hover:bg-green-700">
          {disparando ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <Send className="w-4 h-4" />}
          {disparando ? 'Abrindo...' : `Abrir todos (${destinatarios.length})`}
        </Button>
      </div>

      {/* Lista */}
      <div className="bg-card rounded-xl border border-border shadow-sm">
        <div className="flex items-center gap-3 p-4 border-b border-border">
          <div className="relative flex-1 min-w-48">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input placeholder="Buscar cliente..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
          </div>
          {filtro === 'manual' && (
            <Button size="sm" variant="outline" onClick={selecionarTodos} className="text-xs">Selecionar todos visíveis</Button>
          )}
        </div>

        {clientesFiltrados.length === 0 ? (
          <div className="p-10 text-center text-muted-foreground">
            <MessageCircle className="w-8 h-8 mx-auto mb-2 opacity-30" />
            <p className="text-sm">Nenhum cliente com telefone encontrado para este filtro.</p>
          </div>
        ) : (
          <div className="divide-y divide-border max-h-[520px] overflow-y-auto scrollbar-thin">
            {clientesFiltrados.map(c => {
              const isSel = selecionados.has(c.id);
              const veic = clienteVeiculoMap[c.id];
              const showCheckbox = filtro === 'manual';
              const included = filtro !== 'manual' || isSel;
              return (
                <div key={c.id} className={`flex items-center gap-3 px-4 py-3 ${included ? '' : 'opacity-50'}`}>
                  {showCheckbox && (
                    <Checkbox checked={isSel} onCheckedChange={() => toggleSelecionado(c.id)} />
                  )}
                  <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                    <Users className="w-4 h-4 text-primary" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-foreground truncate">{c.nome}</p>
                    <p className="text-xs text-muted-foreground">{c.telefone}{veic ? ` · ${veic.placa || ''}` : ''}</p>
                  </div>
                  {included && (
                    <a href={linkPara(c)} target="_blank" rel="noopener noreferrer">
                      <Button size="sm" variant="outline" className="gap-1.5 text-green-600 border-green-200 hover:bg-green-50 h-8">
                        <ExternalLink className="w-3.5 h-3.5" /> Abrir
                      </Button>
                    </a>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <p className="text-xs text-muted-foreground mt-3">
        O disparo abre cada conversa no WhatsApp em uma aba nova. Navegadores podem bloquear múltiplos pop-ups —
        autorize pop-ups para este site se o navegador perguntar.
      </p>
    </div>
  );
}