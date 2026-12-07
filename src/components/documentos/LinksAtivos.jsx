import { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { ShieldAlert, Loader2 } from 'lucide-react';
import { differenceInDays, format, parseISO } from 'date-fns';
import { toast } from 'sonner';

// Documentos com link público há mais de 7 dias: lembrete de segurança.
export default function LinksAtivos({ documentos, onChange }) {
  const [loading, setLoading] = useState(false);
  const antigos = documentos.filter(d => d.drive_file_id && d.compartilhado_em && differenceInDays(new Date(), parseISO(d.compartilhado_em)) > 7);

  if (antigos.length === 0) return null;

  async function desativarTodos() {
    setLoading(true);
    const results = [];
    for (let i = 0; i < antigos.length; i += 5) {
      const lote = antigos.slice(i, i + 5).map(d => base44.functions.invoke('driveDocumento', { acao: 'revogar', documento_id: d.id }));
      results.push(...(await Promise.allSettled(lote)));
    }
    const falhas = results.filter(r => r.status === 'rejected' || !r.value?.data?.sucesso).length;
    if (falhas) toast.error(`${falhas} link(s) não puderam ser desativados. Tente novamente ou fale com o suporte.`);
    else toast.success('Todos os links foram desativados.');
    setLoading(false);
    onChange?.();
  }

  return (
    <div className="mb-5 rounded-xl border border-warning/40 bg-warning/5 p-4">
      <div className="flex items-start gap-3">
        <ShieldAlert className="w-5 h-5 text-warning flex-shrink-0 mt-0.5" />
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-foreground">Links ativos há mais de 7 dias ({antigos.length})</p>
          <p className="text-xs text-muted-foreground mt-0.5">Qualquer pessoa com estes links ainda pode ver os documentos.</p>
          <ul className="mt-2 space-y-1">
            {antigos.map(d => (
              <li key={d.id} className="text-xs text-foreground truncate">
                {d.nome}{d.nome_cliente ? ` · ${d.nome_cliente}` : ''} · desde {format(parseISO(d.compartilhado_em), 'dd/MM/yyyy')}
              </li>
            ))}
          </ul>
        </div>
        <Button size="sm" variant="outline" onClick={desativarTodos} disabled={loading} className="flex-shrink-0 text-xs">
          {loading && <Loader2 className="w-3 h-3 mr-1 animate-spin" />} Desativar todos
        </Button>
      </div>
    </div>
  );
}