import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { useAuth } from '@/lib/AuthContext';
import { resolveEmpresaId } from '@/utils/tenantHelper';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { MessageSquare, Save, Zap } from 'lucide-react';
import { toast } from 'sonner';
import { GATILHOS } from '@/utils/gatilhosWhatsApp';

const MODOS = [
  { value: 'manual', label: 'Manual', desc: 'O despachante clica no botão "Notificar Cliente" para enviar' },
  { value: 'assisted', label: 'Assistido', desc: 'Mensagens automáticas enfileiradas nos gatilhos ativos abaixo' },
  { value: 'both', label: 'Ambos', desc: 'Combina automático com botão manual disponível' },
];

export default function ConfiguracaoWhatsApp() {
  const qc = useQueryClient();
  const { user } = useAuth();

  const { data: configs = [], isLoading } = useQuery({
    queryKey: ['config_whatsapp'],
    queryFn: () => base44.entities.ConfiguracaoWhatsApp.list(),
  });

  const { data: modelos = [] } = useQuery({
    queryKey: ['modelos_mensagem'],
    queryFn: () => base44.entities.ModeloMensagem.list('-created_date', 200),
  });

  const config = configs[0] || null;

  const [enabled, setEnabled] = useState(false);
  const [mode, setMode] = useState('manual');
  const [gatilhosAtivos, setGatilhosAtivos] = useState([]);

  useEffect(() => {
    if (config) {
      setEnabled(config.whatsapp_enabled);
      setMode(config.notification_mode || 'manual');
      setGatilhosAtivos(config.gatilhos_ativos || []);
    }
  }, [config]);

  const saveMutation = useMutation({
    mutationFn: (data) =>
      config
        ? base44.entities.ConfiguracaoWhatsApp.update(config.id, data)
        : base44.entities.ConfiguracaoWhatsApp.create({ ...data, empresa_id: resolveEmpresaId(user) }),
    onSuccess: () => {
      qc.invalidateQueries(['config_whatsapp']);
      toast.success('Configuração salva!');
    },
  });

  const setTemplateMutation = useMutation({
    mutationFn: async ({ gatilho, modeloId }) => {
      const modelsWithGatilho = modelos.filter(m => m.gatilho === gatilho);
      await Promise.all(modelsWithGatilho.map(m =>
        base44.entities.ModeloMensagem.update(m.id, { ativo: m.id === modeloId })
      ));
    },
    onSuccess: () => {
      qc.invalidateQueries(['modelos_mensagem']);
      toast.success('Template atualizado!');
    },
  });

  function toggleGatilho(gatilhoValue, checked) {
    setGatilhosAtivos(prev =>
      checked
        ? [...prev, gatilhoValue]
        : prev.filter(g => g !== gatilhoValue)
    );
  }

  function handleSave() {
    saveMutation.mutate({
      whatsapp_enabled: enabled,
      notification_mode: mode,
      gatilhos_ativos: gatilhosAtivos,
    });
  }

  if (isLoading) {
    return <div className="p-5"><div className="h-32 bg-muted animate-pulse rounded-lg" /></div>;
  }

  return (
    <div className="bg-card rounded-xl border border-border shadow-sm">
      <div className="flex items-center justify-between px-5 py-4 border-b border-border">
        <div className="flex items-center gap-2">
          <MessageSquare className="w-4 h-4 text-green-500" />
          <h2 className="text-sm font-semibold">Configuração WhatsApp</h2>
        </div>
      </div>

      <div className="p-5 space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-semibold">Habilitar WhatsApp</p>
            <p className="text-xs text-muted-foreground mt-0.5">Ative para permitir notificações aos clientes</p>
          </div>
          <Switch checked={enabled} onCheckedChange={setEnabled} />
        </div>

        {enabled && (
          <>
            <div>
              <Label className="text-sm font-semibold">Modo de Notificação</Label>
              <Select value={mode} onValueChange={setMode}>
                <SelectTrigger className="mt-1.5">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {MODOS.map(m => (
                    <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground mt-1.5">
                {MODOS.find(m => m.value === mode)?.desc}
              </p>
            </div>

            <div>
              <div className="flex items-center gap-2 mb-3">
                <Zap className="w-4 h-4 text-orange-500" />
                <p className="text-sm font-semibold">Gatilhos Automáticos</p>
              </div>
              <p className="text-xs text-muted-foreground mb-3">
                Habilite os gatilhos e selecione o template de mensagem para cada evento. As mensagens são enfileiradas na Central de Notificações, prontas para envio via WhatsApp.
              </p>
              <div className="space-y-2">
                {GATILHOS.map(g => {
                  const isActive = gatilhosAtivos.includes(g.value);
                  const modelosGatilho = modelos.filter(m => m.gatilho === g.value);
                  const modeloAtivo = modelosGatilho.find(m => m.ativo !== false);

                  return (
                    <div key={g.value} className={`flex items-center gap-3 p-3 rounded-lg border transition-colors ${isActive ? 'border-green-200 bg-green-50/50' : 'border-border bg-muted/30'}`}>
                      <Switch checked={isActive} onCheckedChange={(v) => toggleGatilho(g.value, v)} />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-base">{g.icon}</span>
                          <p className="text-sm font-medium">{g.label}</p>
                        </div>
                        <p className="text-xs text-muted-foreground mt-0.5">{g.desc}</p>
                      </div>
                      <div className="w-52 flex-shrink-0">
                        <Select
                          value={modeloAtivo?.id || ''}
                          onValueChange={(v) => setTemplateMutation.mutate({ gatilho: g.value, modeloId: v })}
                          disabled={!isActive}
                        >
                          <SelectTrigger className="h-8 text-xs">
                            <SelectValue placeholder={modelosGatilho.length === 0 ? 'Sem template' : 'Selecionar...'} />
                          </SelectTrigger>
                          <SelectContent>
                            {modelosGatilho.map(m => (
                              <SelectItem key={m.id} value={m.id}>{m.nome}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  );
                })}
              </div>
              <p className="text-xs text-muted-foreground mt-2">
                💡 Crie e edite os templates na seção "Modelos de Mensagem" abaixo. Cada gatilho usa o template marcado como ativo.
              </p>
            </div>
          </>
        )}

        <Button onClick={handleSave} disabled={saveMutation.isPending} className="gap-2">
          <Save className="w-4 h-4" />
          {saveMutation.isPending ? 'Salvando...' : 'Salvar Configuração'}
        </Button>
      </div>
    </div>
  );
}