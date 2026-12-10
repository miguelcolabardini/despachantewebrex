/** Estado vazio honesto: diz o que falta, sem gráfico vazio nem número inventado. */
export default function SemDados({ texto = 'Sem dados nos últimos 30 dias.' }) {
  return <p className="py-8 text-center text-sm text-muted-foreground">{texto}</p>;
}