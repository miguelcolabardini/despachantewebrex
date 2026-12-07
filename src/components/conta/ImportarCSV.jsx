import { useState } from 'react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { FileUp } from 'lucide-react';
import { ENTIDADES_IMPORTACAO } from '@/utils/camposImportacao';
import useImportacao from '@/hooks/useImportacao';
import ImportacaoFluxo from '@/components/importacao/ImportacaoFluxo';

export default function ImportarCSV() {
  const [entidade, setEntidade] = useState('Cliente');
  const imp = useImportacao(entidade);

  return (
    <div className="bg-card rounded-xl border border-border shadow-sm overflow-hidden">
      <div className="flex items-start gap-3 p-5 border-b border-border">
        <div className="w-10 h-10 rounded-lg bg-success/10 flex items-center justify-center flex-shrink-0">
          <FileUp className="w-5 h-5 text-success" />
        </div>
        <div className="flex-1">
          <h3 className="text-sm font-semibold text-foreground">Importar dados (Excel ou CSV)</h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            Envie uma planilha .xlsx ou .csv. Antes de gravar, você confere uma prévia e a lista de erros.
          </p>
        </div>
      </div>

      <div className="p-5 space-y-4">
        <div>
          <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Tipo de dado</label>
          <Select value={entidade} onValueChange={(v) => { setEntidade(v); imp.reset(); }} disabled={imp.processando}>
            <SelectTrigger className="w-full sm:w-64"><SelectValue /></SelectTrigger>
            <SelectContent>
              {Object.entries(ENTIDADES_IMPORTACAO).map(([v, c]) => <SelectItem key={v} value={v}>{c.label}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <ImportacaoFluxo imp={imp} />
      </div>
    </div>
  );
}