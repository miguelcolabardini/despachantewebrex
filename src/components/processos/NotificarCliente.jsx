import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { MessageCircle, Send, Eye, Sparkles, ChevronDown } from 'lucide-react';
import { toast } from 'sonner';
import { replaceVariables, buildTemplateData, openWhatsApp, STATUS_LABELS } from '@/utils/whatsappHelpers';
import { gerarMensagemProcesso } from '@/utils/aiHelpers';

export default function NotificarCliente({ processo, cliente, veiculo, tipoServico, modo, cobranca }) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [mensagemFinal, setMensagemFinal] = useState('');
  const [modeloSelecionado, setModeloSelecionado] = useState(null);
  const [gerandoIA, setGerandoIA] = useState(false);
  const [showModelList, setShowModelList] = useState(false);

  const { data: modelos = [] } = useQuery({
    queryKey: ['modelos_mensagem'],
    queryFn: () => base44.entities.ModeloMensagem.list('-created_date', 200),
    enabled: open,
  });

  const { data: configs = [] } = useQuery({
    queryKey: ['config_whatsapp'],
    queryFn: () => base44.entities.ConfiguracaoWhatsApp.list(),
  });

  const config = configs[0];
  const whatsappEnabled = config?.whatsapp_enabled;
  const notificationMode = config?.notification_mode || 'manual';

  const saveHistoricoMutation = useMutation({
    mutationFn: (data) => base44.entities.HistoricoNotificacao.create(data),
    onSuccess: () => qc.invalidateQueries(['historico_notificacao']),
  });

  const templateData = buildTemplateData({ processo, cliente, veiculo, tipoServico, cobranca });

  // Modelos ativos filtrados por categoria do status atual primeiro, depois os demais
  const modelosAtivos = useMemo(() => modelos.filter(m => m.ativo !== false), [modelos]);

  const modeloPadrao = useMemo(() =>
    modelosAtivos.find(m => m.status_gatilho === processo.status) || modelosAtivos[0] || null,
    [modelosAtivos, processo.status]
  );

  if (!whatsappEnabled) return null;
  if (notificationMode === 'assisted' && modo !== 'assisted') return null;

  function prepararMensagem() {
    if (modelosAtivos.length === 0) {
      toast.error('Nenhum modelo de mensagem cadastrado. Crie modelos em Configurações > Modelos de Mensagem.');
      return;
    }
    const modelo = modeloPadrao;
    setModeloSelecionado(modelo);
    setMensagemFinal(replaceVariables(modelo.mensagem, templateData));
    setOpen(true);
  }

  function selecionarModelo(modelo) {
    setModeloSelecionado(modelo);
    setMensagemFinal(replaceVariables(modelo.mensagem, templateData));
    setShowModelList(false);
  }

  async function gerarComIA() {
    setGerandoIA(true);
    try {
      const msg = await gerarMensagemProcesso({ processo, cliente, veiculo, tipoServico });
      setMensagemFinal(msg);
      setModeloSelecionado(null);
      toast.success('Mensagem gerada com IA!');
    } catch {
      toast.error('Erro ao gerar mensagem. Tente novamente.');
    } finally {
      setGerandoIA(false);
    }
  }

  function editarMensagem(texto) {
    setMensagemFinal(texto);
  }

  function enviarWhatsApp() {
    if (!cliente?.telefone) {
      toast.error('Cliente sem telefone cadastrado.');
      return;
    }
    openWhatsApp(cliente.telefone, mensagemFinal);

    saveHistoricoMutation.mutate({
      processo_id: processo.id,
      cliente_id: cliente.id,
      status_processo: processo.status,
      mensagem_enviada: mensagemFinal,
      modelo_id: modeloSelecionado?.id || null,
      gatilho: modeloSelecionado?.gatilho || '',
      modo_envio: 'manual',
      status_envio: 'enviado',
      data_envio: new Date().toISOString(),
      enviado_por: 'Despachante',
    });

    setOpen(false);
    toast.success('WhatsApp aberto com mensagem pronta!');
  }

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        className="gap-2 text-green-600 border-green-200 hover:bg-green-50 hover:text-green-700 h-9"
        onClick={prepararMensagem}
      >
        <MessageCircle className="w-4 h-4" /> Notificar Cliente
      </Button>

      <Button
        variant="ghost"
        size="sm"
        className="gap-1.5 text-purple-600 hover:bg-purple-50 h-9"
        onClick={gerarComIA}
        disabled={gerandoIA}
      >
        {gerandoIA ? (
          <div className="w-3.5 h-3.5 border-2 border-purple-300 border-t-purple-600 rounded-full animate-spin" />
        ) : (
          <Sparkles className="w-3.5 h-3.5" />
        )}
        Gerar com IA
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <MessageCircle className="w-4 h-4 text-green-500" /> Notificar Cliente
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-3 py-2">
            {/* Seletor de modelo */}
            <div className="relative">
              <button
                onClick={() => setShowModelList(!showModelList)}
                className="w-full flex items-center justify-between px-3 py-2.5 rounded-lg border border-border bg-muted/30 hover:bg-muted/50 transition-colors text-sm"
              >
                <div className="flex items-center gap-2">
                  <span className="font-medium text-foreground">
                    {modeloSelecionado?.nome || 'Modelo personalizado (IA)'}
                  </span>
                  {modeloSelecionado && (
                    <span className="text-xs text-muted-foreground">
                      ({STATUS_LABELS[processo.status] || processo.status})
                    </span>
                  )}
                </div>
                <ChevronDown className={`w-4 h-4 text-muted-foreground transition-transform ${showModelList ? 'rotate-180' : ''}`} />
              </button>

              {showModelList && (
                <div className="absolute z-10 top-full left-0 right-0 mt-1 bg-popover border border-border rounded-lg shadow-lg max-h-60 overflow-y-auto">
                  {modelosAtivos.map(m => (
                    <button
                      key={m.id}
                      onClick={() => selecionarModelo(m)}
                      className={`w-full text-left px-3 py-2.5 hover:bg-muted/50 transition-colors border-b border-border last:border-b-0 ${
                        modeloSelecionado?.id === m.id ? 'bg-primary/5' : ''
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium text-foreground">{m.nome}</span>
                        {m.status_gatilho === processo.status && (
                          <span className="text-[10px] bg-green-100 text-green-700 px-1.5 py-0.5 rounded-full font-medium">sugerido</span>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground line-clamp-1 mt-0.5">{m.mensagem.slice(0, 70)}...</p>
                    </button>
                  ))}
                  <button
                    onClick={() => { setShowModelList(false); gerarComIA(); }}
                    className="w-full flex items-center gap-2 text-left px-3 py-2.5 hover:bg-purple-50 transition-colors text-purple-600 text-sm font-medium"
                  >
                    <Sparkles className="w-3.5 h-3.5" /> Gerar nova mensagem com IA
                  </button>
                </div>
              )}
            </div>

            {/* Editor da mensagem */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <p className="text-xs font-medium text-muted-foreground">Mensagem (editável):</p>
                <span className="text-xs text-muted-foreground">{mensagemFinal.length} caracteres</span>
              </div>
              <textarea
                value={mensagemFinal}
                onChange={e => editarMensagem(e.target.value)}
                className="w-full h-40 resize-none rounded-lg border border-border bg-background p-3 text-sm leading-relaxed focus:outline-none focus:ring-1 focus:ring-primary"
                placeholder="Digite ou selecione um modelo..."
              />
            </div>

            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Send className="w-3 h-3" />
              <span>Para: {cliente?.nome} · {cliente?.telefone || 'sem telefone'}</span>
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button variant="ghost" onClick={gerarComIA} disabled={gerandoIA} className="gap-1.5 text-purple-600">
              {gerandoIA ? <div className="w-3.5 h-3.5 border-2 border-purple-300 border-t-purple-600 rounded-full animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
              Gerar com IA
            </Button>
            <Button onClick={enviarWhatsApp} className="gap-2 bg-green-600 hover:bg-green-700" disabled={!cliente?.telefone || !mensagemFinal}>
              <Send className="w-4 h-4" /> Abrir WhatsApp
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}