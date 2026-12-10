import { Link } from 'react-router-dom';

/**
 * Um número com rótulo, variação absoluta contra o mês anterior e, opcionalmente,
 * a ação que abre a lista que gerou o número.
 * `delta` (número) define a cor; `deltaTexto` define o texto exibido.
 */
export default function Metrica({ label, valor, delta, deltaTexto, deltaSufixo = '', nota, acao }) {
  const temDelta = deltaTexto !== undefined ? deltaTexto !== null : delta !== null && delta !== undefined;
  const texto =
    deltaTexto !== undefined && deltaTexto !== null
      ? deltaTexto
      : `${delta > 0 ? '+' : ''}${delta}${deltaSufixo}`;
  const tom =
    delta > 0 ? 'text-success' : delta < 0 ? 'text-destructive' : 'text-muted-foreground';

  return (
    <div className="bg-card border border-border rounded-xl p-4">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-semibold text-foreground tabular-nums">{valor}</p>

      {temDelta && (
        <p className={`mt-1 text-xs tabular-nums ${tom}`}>{texto} contra o mês anterior</p>
      )}

      {nota && <p className="mt-1 text-xs text-muted-foreground">{nota}</p>}

      {acao && (
        <Link
          to={acao.to}
          className="mt-2 inline-block rounded text-xs font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {acao.label}
        </Link>
      )}
    </div>
  );
}