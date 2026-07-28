import { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Download, Loader2, Mail, Database, FileText } from 'lucide-react';
import { toast } from 'sonner';

export default function BackupDados() {
  const [enviando, setEnviando] = useState(false);

  async function solicitarBackup() {
    setEnviando(true);
    try {
      const res = await base44.functions.invoke('solicitarBackup', {});
      if (res.data?.sucesso) {
        toast.success(`Backup enviado! ${res.data.total_registros} registros enviados para o administrador.`);
      } else {
        toast.info(res.data?.message || 'Não há dados para backup no momento.');
      }
    } catch (e) {
      toast.error('Erro ao solicitar backup.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="bg-card rounded-xl border border-border shadow-sm overflow-hidden">
      <div className="flex items-start gap-3 p-5 border-b border-border">
        <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
          <Database className="w-5 h-5 text-primary" />
        </div>
        <div className="flex-1">
          <h3 className="text-sm font-semibold text-foreground">Backup de Dados</h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            Solicite o backup completo dos seus dados (clientes, veículos, processos, cobranças e mais).
            O arquivo será enviado por e-mail para o administrador da plataforma.
          </p>
        </div>
      </div>
      <div className="p-5">
        <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/30 border border-border mb-4">
          <FileText className="w-4 h-4 text-muted-foreground flex-shrink-0" />
          <p className="text-xs text-muted-foreground">
            O backup inclui: clientes, veículos, processos, cobranças, documentos, orçamentos, agendamentos e leads.
          </p>
        </div>
        <Button onClick={solicitarBackup} disabled={enviando} className="gap-2 w-full sm:w-auto">
          {enviando ? <Loader2 className="w-4 h-4 animate-spin" /> : <Mail className="w-4 h-4" />}
          {enviando ? 'Enviando...' : 'Solicitar Backup'}
        </Button>
      </div>
    </div>
  );
}