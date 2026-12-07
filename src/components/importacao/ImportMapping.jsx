import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ArrowRight, AlertCircle, Loader2 } from 'lucide-react';
import { tituloCampo } from '@/utils/camposImportacao';

const NAO_IMPORTAR = '__nao_importar__';

export default function ImportMapping({ imp }) {
  const atualizar = (coluna, campo) => imp.setMapping((m) => ({ ...m, [coluna]: campo === NAO_IMPORTAR ? '' : campo }));

  return (
    <div className="space-y-4">
      <p className="text-xs text-muted-foreground">Relacione as colunas da planilha com os campos do sistema. A sugestão foi feita automaticamente.</p>
      <div className="max-h-[300px] overflow-y-auto space-y-2 scrollbar-thin pr-1">
        {imp.headers.map((h) => (
          <div key={h} className="flex items-center gap-2">
            <div className="flex-1 min-w-0 text-xs font-mono text-muted-foreground truncate bg-muted/40 rounded px-2 py-1.5 border border-border">{h}</div>
            <ArrowRight className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />
            <div className="flex-1 min-w-0">
              <Select value={imp.mapping[h] || NAO_IMPORTAR} onValueChange={(v) => atualizar(h, v)}>
                <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={NAO_IMPORTAR} className="text-xs">Não importar</SelectItem>
                  {imp.config.fields.map((f) => <SelectItem key={f} value={f} className="text-xs">{tituloCampo(f)}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
        ))}
      </div>

      {imp.faltando.length > 0 && (
        <div className="flex items-start gap-2 text-xs text-warning bg-warning/5 border border-warning/20 rounded-lg px-3 py-2">
          <AlertCircle className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
          <span>Campos obrigatórios sem coluna: <strong>{imp.faltando.map(tituloCampo).join(', ')}</strong></span>
        </div>
      )}
      {imp.error && <p className="text-xs text-destructive">{imp.error}</p>}

      <div className="flex items-center justify-between gap-2">
        <Button variant="outline" size="sm" onClick={imp.reset}>Voltar</Button>
        <span className="text-xs text-muted-foreground">{imp.rows.length} linha(s) na planilha</span>
        <Button size="sm" onClick={() => imp.analisar()} disabled={imp.processando || imp.faltando.length > 0}>
          {imp.processando && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Ver prévia
        </Button>
      </div>
    </div>
  );
}