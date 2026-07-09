import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { useAuth } from '@/lib/AuthContext';
import { resolveEmpresaId } from '@/utils/tenantHelper';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { MessageSquare, Save } from 'lucide-react';
import { toast } from 'sonner';

const MODOS = [
  { value: 'manual', label: 'Manual', desc: 'O despachante clica no botão "Notificar Cliente" para enviar' },
  { value: 'assisted', label: 'Assistido', desc: 'Ao mudar o status, o sistema prepara a mensagem automaticamente' },
  { value: 'both', label: 'Ambos', desc: 'Combina envio automático com botão manual disponível' },
];

export default function ConfiguracaoWhatsApp() {
  const qc = useQueryClient();
  const { user } = useAuth();

  const { data: configs = [], isLoading } = useQuery({
    queryKey: ['config_whatsapp'],
    queryFn: () => base44.entities.ConfiguracaoWhatsApp.list(),
  });

  const config = configs[0] || null;

  const [enabled, setEnabled] = useState(false);
  const [mode, setMode] = useState('manual');

  useEffect(() => {
    if (config) {
      setEnabled(config.whatsapp_enabled);
      setMode(config.notification_mode || 'manual');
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

  function handleSave() {
    saveMutation.mutate({ whatsapp_enabled: enabled, notification_mode: mode });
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
        {/* Toggle principal */}
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-semibold">Habilitar WhatsApp</p>
            <p className="text-xs text-muted-foreground mt-0.5">Ative para permitir notificações aos clientes</p>
          </div>
          <Switch checked={enabled} onCheckedChange={setEnabled} />
        </div>

        {/* Modo */}
        {enabled && (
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
        )}

        {/* Save */}
        <Button onClick={handleSave} disabled={saveMutation.isPending} className="gap-2">
          <Save className="w-4 h-4" />
          {saveMutation.isPending ? 'Salvando...' : 'Salvar Configuração'}
        </Button>
      </div>
    </div>
  );
}