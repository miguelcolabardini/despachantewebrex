import { descreverErro } from '@/utils/validacaoImportacao';

const MAX_EXIBIDOS = 50;

export default function ImportErros({ linhas }) {
  const erros = linhas.flatMap((l) => l.erros.map((e, i) => ({ ...e, linha: l.linha, key: `${l.linha}-${i}` })));
  return (
    <div className="max-h-40 overflow-y-auto scrollbar-thin rounded-lg border border-destructive/20 bg-destructive/5 p-2 space-y-1">
      {erros.slice(0, MAX_EXIBIDOS).map((e) => (
        <p key={e.key} className="text-[11px] text-foreground">
          <span className="font-semibold">Linha {e.linha}</span>: {descreverErro(e)}{e.valor ? ` (valor: ${e.valor})` : ''}
        </p>
      ))}
      {erros.length > MAX_EXIBIDOS && (
        <p className="text-[11px] text-muted-foreground">E mais {erros.length - MAX_EXIBIDOS} erro(s). Baixe o relatório para ver todos.</p>
      )}
    </div>
  );
}