import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { ShieldAlert, Loader2 } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { acaoDrive, avisarAuditoria, haMaisDe7Dias } from '@/utils/documentosDrive';

// Lembrete de segurança: lista completa (consultada no servidor) dos links que exigem atenção.
export default function LinksAtivos({ onChange }) {
  const qc = useQueryClient();
  const [loading, setLoading] = useState(false);
  const [resumo, setResumo] = useState(null);
  const { data } = useQuery({ queryKey: ['links-drive'], queryFn: () => acaoDrive('listar_links') });

  const alerta = (data?.links || []).filter(l => l.estado !== 'compartilhado' || haMaisDe7Dias(l.compartilhado_em));
  if (alerta.length === 0 && !resumo) return null;

  async function desativarTodos() {
    setLoading(true);
    const r = { encontrados: alerta.length, revogados: 0, falhas: 0, nao_confirmados: 0 };
    for (let i = 0; i < alerta.length; i += 3) {
      const lote = await Promise.all(alerta.slice(i, i + 3).map(l => acaoDrive('revogar', { documento_id: l.id })));
      for (const d of lote) {
        avisarAuditoria(d);
        if (d.sucesso) r.revogados++;
        else if (d.resultado === 'falhou') r.falhas++;
        else r.nao_confirmados++;
      }
    }
    setResumo(r);
    setLoading(false);
    qc.invalidateQueries({ queryKey: ['links-drive'] });
    onChange?.();
  }

  return (
    <div className="mb-5 rounded-xl border border-warning/40 bg-warning/5 p-4">
      <div className="flex items-start gap-3">
        <ShieldAlert className="w-5 h-5 text-warning flex-shrink-0 mt-0.5" />
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-foreground">Links que exigem atenção ({alerta.length})</p>
          <p className="text-xs text-muted-foreground mt-0.5">Links ativos há mais de 7 dias ou com desativação não confirmada.</p>
          <ul className="mt-2 space-y-1">
            {alerta.map(l => (
              <li key={l.id} className="text-xs text-foreground truncate">
                {l.nome}{l.nome_cliente ? ` · ${l.nome_cliente}` : ''}
                {l.compartilhado_em ? ` · desde ${format(parseISO(l.compartilhado_em), 'dd/MM/yyyy HH:mm')}` : ''}
                {l.estado !== 'compartilhado' && <span className="text-destructive"> · desativação não confirmada</span>}
              </li>
            ))}
          </ul>
          {resumo && (
            <p className={`text-xs mt-2 font-medium ${resumo.revogados === resumo.encontrados ? 'text-success' : 'text-destructive'}`}>
              Encontrados: {resumo.encontrados} · Desativados: {resumo.revogados} · Falharam: {resumo.falhas} · Não confirmados: {resumo.nao_confirmados}
            </p>
          )}
        </div>
        {alerta.length > 0 && (
          <Button size="sm" variant="outline" onClick={desativarTodos} disabled={loading} className="flex-shrink-0 text-xs">
            {loading && <Loader2 className="w-3 h-3 mr-1 animate-spin" />} Desativar todos
          </Button>
        )}
      </div>
    </div>
  );
}