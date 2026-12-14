// Regra unica de classificacao de cobrancas por vencimento.
// Cobranca SEM data de vencimento nunca e considerada vencida.

export type SituacaoCobranca = 'vencida' | 'a_vencer' | 'sem_vencimento';

export function hojeISO(): string {
  return new Date().toISOString().slice(0, 10);
}

export function classificarCobranca(cobranca: any, hoje: string = hojeISO()): SituacaoCobranca {
  const vencimento = String(cobranca?.vencimento || '').slice(0, 10);
  if (!vencimento) return 'sem_vencimento';
  return vencimento < hoje ? 'vencida' : 'a_vencer';
}

/** Ordena do mais atrasado ao mais recente (sem vencimento por ultimo). */
export function ordenarPorAtraso(itens: any[]) {
  const peso = (i: any) => (i.situacao === 'vencida' ? 0 : i.situacao === 'a_vencer' ? 1 : 2);
  return [...(itens || [])].sort((a, b) => {
    const pa = peso(a);
    const pb = peso(b);
    if (pa !== pb) return pa - pb;
    const va = String(a.vencimento || '');
    const vb = String(b.vencimento || '');
    if (va && vb && va !== vb) return va < vb ? -1 : 1;
    return 0;
  });
}

export function resumoCobrancas(lista: any[], hoje: string = hojeISO()) {
  const itens = (lista || []).map((c) => ({ ...c, situacao: classificarCobranca(c, hoje) }));
  const soma = (arr: any[]) => arr.reduce((acc, c) => acc + (Number(c.valor) || 0), 0);
  const vencidas = itens.filter((i) => i.situacao === 'vencida');
  const aVencer = itens.filter((i) => i.situacao === 'a_vencer');
  const semVencimento = itens.filter((i) => i.situacao === 'sem_vencimento');
  return {
    itens,
    vencidas,
    aVencer,
    semVencimento,
    totalPendente: soma(itens),
    totalVencido: soma(vencidas),
    totalAVencer: soma(aVencer) + soma(semVencimento),
  };
}