export const quantidadeItem = (it) => Number(it.quantidade) > 0 ? Number(it.quantidade) : 1;

export const subtotalItem = (it) => quantidadeItem(it) * (Number(it.valor) || 0);

export const subtotalItens = (itens = []) => itens.reduce((a, it) => a + subtotalItem(it), 0);

export const totalOrcamento = (itens, desconto) => Math.max(0, subtotalItens(itens) - (Number(desconto) || 0));

export const formatarBRL = (n) =>
  `R$ ${Number(n || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;