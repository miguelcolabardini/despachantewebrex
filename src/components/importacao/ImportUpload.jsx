import { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { FileSpreadsheet, Download, AlertCircle, Loader2 } from 'lucide-react';
import { tituloCampo, LIMITE_LINHAS_IMPORTACAO } from '@/utils/camposImportacao';

export default function ImportUpload({ imp }) {
  const fileRef = useRef(null);
  const [dragOver, setDragOver] = useState(false);

  const enviar = (file) => {
    if (file) imp.carregarArquivo(file);
    if (fileRef.current) fileRef.current.value = '';
  };

  return (
    <div className="space-y-3">
      <div
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => { e.preventDefault(); setDragOver(false); enviar(e.dataTransfer.files?.[0]); }}
        onClick={() => !imp.processando && fileRef.current?.click()}
        className={`border-2 border-dashed rounded-xl p-6 text-center transition-all cursor-pointer ${dragOver ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50 hover:bg-muted/30'}`}
      >
        <input ref={fileRef} type="file" accept=".xlsx,.csv" onChange={(e) => enviar(e.target.files?.[0])} className="hidden" />
        <div className="flex flex-col items-center gap-2">
          <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center">
            {imp.processando ? <Loader2 className="w-6 h-6 text-primary animate-spin" /> : <FileSpreadsheet className="w-6 h-6 text-primary" />}
          </div>
          <p className="text-sm font-medium text-foreground">{imp.processando ? 'Lendo planilha...' : 'Clique ou arraste uma planilha .xlsx ou .csv'}</p>
          <p className="text-xs text-muted-foreground">Até {LIMITE_LINHAS_IMPORTACAO.toLocaleString('pt-BR')} linhas por importação</p>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-lg bg-muted/30 border border-border">
        <p className="text-xs text-muted-foreground">
          <span className="font-medium text-foreground">Obrigatórios: </span>
          {imp.config.requiredFields.length ? imp.config.requiredFields.map(tituloCampo).join(', ') : 'nenhum'}
        </p>
        <Button type="button" size="sm" variant="outline" className="gap-2 h-8 text-xs flex-shrink-0" onClick={imp.baixarModelo}>
          <Download className="w-3.5 h-3.5" /> Baixar planilha modelo
        </Button>
      </div>

      {imp.error && (
        <div className="flex items-start gap-2 text-sm text-destructive bg-destructive/5 border border-destructive/20 rounded-lg px-4 py-3">
          <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
          <span>{imp.error}</span>
        </div>
      )}
    </div>
  );
}