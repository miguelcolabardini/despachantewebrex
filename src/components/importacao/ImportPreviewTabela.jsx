import { tituloCampo } from '@/utils/camposImportacao';

export default function ImportPreviewTabela({ linhas, campos }) {
  return (
    <div>
      <p className="text-xs font-semibold mb-1.5">Prévia das primeiras {linhas.length} linhas</p>
      <div className="overflow-x-auto border border-border rounded-lg max-h-64 scrollbar-thin">
        <table className="w-full text-[11px]">
          <thead className="bg-muted/50 sticky top-0">
            <tr>
              <th className="px-2 py-1.5 text-left font-semibold">Linha</th>
              <th className="px-2 py-1.5 text-left font-semibold">Situação</th>
              {campos.map((c) => <th key={c} className="px-2 py-1.5 text-left font-semibold whitespace-nowrap">{tituloCampo(c)}</th>)}
            </tr>
          </thead>
          <tbody>
            {linhas.map((l) => (
              <tr key={l.linha} className="border-t border-border">
                <td className="px-2 py-1.5 text-muted-foreground">{l.linha}</td>
                <td className="px-2 py-1.5 whitespace-nowrap">
                  {l.erros.length
                    ? <span className="text-destructive font-medium">Com erro</span>
                    : l.existenteId ? <span className="text-warning font-medium">Já cadastrado</span> : <span className="text-success font-medium">Nova</span>}
                </td>
                {campos.map((c) => <td key={c} className="px-2 py-1.5 whitespace-nowrap max-w-[180px] truncate">{l.dados[c] ?? ''}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}