/** Distribuição em barras horizontais com o número escrito ao lado. */
export default function BarrasHorizontais({ itens, formatarValor }) {
  const max = Math.max(1, ...itens.map((i) => i.valor || 0));

  return (
    <div className="space-y-3">
      {itens.map((item) => (
        <div key={item.label}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="text-foreground">{item.label}</span>
            <span className="font-medium text-foreground tabular-nums">
              {formatarValor ? formatarValor(item.valor) : item.valor}
            </span>
          </div>
          <div className="mt-1 h-2 overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-primary"
              style={{ width: `${((item.valor || 0) / max) * 100}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}