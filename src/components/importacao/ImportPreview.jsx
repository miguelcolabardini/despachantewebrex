import { Button } from '@/components/ui/button';
import { Loader2, Download } from 'lucide-react';
import { tituloCampo } from '@/utils/camposImportacao';
import ImportPreviewTabela from '@/components/importacao/ImportPreviewTabela';
import ImportErros from '@/components/importacao/ImportErros';

export default function ImportPreview({ imp }) {
  const validas = imp.linhas.filter((l) => !l.erros.length);
  const existentes = validas.filter((l) => l.existenteId).length;
  const comErro = imp.linhas.length - validas.length;
  const aGravar = validas.length - (imp.acaoDuplicados === 'ignorar' ? existentes : 0);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="rounded-lg border border-border p-2"><p className="text-lg font-bold">{imp.linhas.length}</p><p className="text-[11px] text-muted-foreground">linhas lidas</p></div>
        <div className="rounded-lg border border-success/30 bg-success/5 p-2"><p className="text-lg font-bold text-success">{validas.length}</p><p className="text-[11px] text-muted-foreground">válidas</p></div>
        <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-2"><p className="text-lg font-bold text-destructive">{comErro}</p><p className="text-[11px] text-muted-foreground">com erro</p></div>
      </div>

      {existentes > 0 && (
        <div className="rounded-lg border border-warning/30 bg-warning/5 p-3 space-y-2">
          <p className="text-xs">
            <strong>{existentes}</strong> linha(s) têm {tituloCampo(imp.config.chaveDuplicado)} que já existe no sistema. O que fazer com elas?
          </p>
          <div className="flex gap-2">
            {[['ignorar', 'Ignorar'], ['atualizar', 'Atualizar cadastro']].map(([v, l]) => (
              <Button key={v} type="button" size="sm" className="h-7 text-xs" variant={imp.acaoDuplicados === v ? 'default' : 'outline'} onClick={() => imp.setAcaoDuplicados(v)}>{l}</Button>
            ))}
          </div>
        </div>
      )}

      <ImportPreviewTabela linhas={imp.linhas.slice(0, 10)} campos={imp.config.fields.filter((f) => Object.values(imp.mapping).includes(f))} />

      {comErro > 0 && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold">Erros por linha</p>
            <Button type="button" size="sm" variant="outline" className="h-7 text-xs gap-1" onClick={imp.baixarErros}>
              <Download className="w-3 h-3" /> Baixar relatório de erros
            </Button>
          </div>
          <ImportErros linhas={imp.linhas} />
        </div>
      )}

      {imp.error && <p className="text-xs text-destructive">{imp.error}</p>}

      <div className="flex items-center justify-between gap-2">
        <Button variant="outline" size="sm" onClick={imp.reset} disabled={imp.processando}>Cancelar</Button>
        <Button size="sm" onClick={imp.confirmar} disabled={imp.processando || aGravar === 0}>
          {imp.processando && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
          {imp.processando ? 'Importando...' : `Importar ${aGravar} registro(s)`}
        </Button>
      </div>
    </div>
  );
}