/**
 * Bloco de conteúdo com título que descreve o achado e, quando existe,
 * a ação ligada ao número.
 */
export default function Secao({ titulo, descricao, acao, children, className = '' }) {
  return (
    <section className={`bg-card border border-border rounded-xl ${className}`}>
      <header className="flex flex-wrap items-start justify-between gap-3 px-5 py-4 border-b border-border">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-foreground">{titulo}</h2>
          {descricao && <p className="mt-0.5 text-sm text-muted-foreground">{descricao}</p>}
        </div>
        {acao}
      </header>
      <div className="p-5">{children}</div>
    </section>
  );
}