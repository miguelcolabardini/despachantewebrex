import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { MessageCircle, Send, Eye, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { replaceVariables, buildTemplateData, openWhatsApp, STATUS_LABELS } from '@/utils/whatsappHelpers';
import { gerarMensagemProcesso } from '@/utils/aiHelpers';

export default function NotificarCliente({ processo, cliente, veiculo, tipoServico, modo }) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [mensagemFinal, setMensagemFinal] = useState('');
  const [gerandoIA, setGerandoIA] = useState(false);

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

  if (!whatsappEnabled) return null;
  // Só exibe o botão manual se modo for manual ou both
  if (notificationMode === 'assisted' && modo !== 'assisted') return null;

  const templateData = buildTemplateData({ processo, cliente, veiculo, tipoServico });

  // Buscar modelo compatível com status atual
  const modeloAtivo = modelos.find(m =>
    m.ativo !== false &&
    m.status_gatilho === processo.status
  );

  function prepararMensagem() {
    if (!modeloAtivo) {
      toast.error(`Nenhum modelo ativo encontrado para o status "${STATUS_LABELS[processo.status] || processo.status}".`);
      return;
    }
    const msg = replaceVariables(modeloAtivo.mensagem, templateData);
    setMensagemFinal(msg);
    setOpen(true);
  }

  async function gerarComIA() {
    setGerandoIA(true);
    try {
      const msg = await gerarMensagemProcesso({ processo, cliente, veiculo, tipoServico });
      setMensagemFinal(msg);
      setOpen(true);
      toast.success('Mensagem gerada com IA!');
    } catch {
      toast.error('Erro ao gerar mensagem. Tente novamente.');
    } finally {
      setGerandoIA(false);
    }
  }

  function enviarWhatsApp() {
    if (!cliente?.telefone) {
      toast.error('Cliente sem telefone cadastrado.');
      return;
    }
    openWhatsApp(cliente.telefone, mensagemFinal);

    // Registrar histórico
    saveHistoricoMutation.mutate({
      processo_id: processo.id,
      cliente_id: cliente.id,
      status_processo: processo.status,
      mensagem_enviada: mensagemFinal,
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
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <MessageCircle className="w-4 h-4 text-green-500" /> Notificar Cliente
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-3 py-2">
            <div className="flex items-center gap-2 text-sm">
              <span className="text-muted-foreground">Status:</span>
              <span className="font-medium">{STATUS_LABELS[processo.status] || processo.status}</span>
            </div>
            <div className="flex items-center gap-2 text-sm">
              <span className="text-muted-foreground">Modelo:</span>
              <span className="font-medium">{modeloAtivo?.nome || 'Nenhum'}</span>
            </div>

            <div>
              <p className="text-xs font-medium text-muted-foreground mb-1.5">Mensagem que será enviada:</p>
              <div className="bg-[#e7f3e9] rounded-lg p-4 max-h-60 overflow-y-auto">
                <p className="text-sm text-gray-800 whitespace-pre-line leading-relaxed">{mensagemFinal}</p>
              </div>
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button variant="ghost" onClick={gerarComIA} disabled={gerandoIA} className="gap-1.5 text-purple-600">
              {gerandoIA ? <div className="w-3.5 h-3.5 border-2 border-purple-300 border-t-purple-600 rounded-full animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
              Regenerar
            </Button>
            <Button onClick={enviarWhatsApp} className="gap-2 bg-green-600 hover:bg-green-700" disabled={!cliente?.telefone}>
              <Send className="w-4 h-4" /> Abrir WhatsApp
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}