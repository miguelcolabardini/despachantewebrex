import { exportarPlanilha, mascararCpf } from '@/utils/planilhaExcel';
import { gerarPdfLista } from '@/utils/pdfLista';
import { formatarBRL } from '@/utils/orcamentoCalculo';

const STATUS = {
  aguardando_docs: 'Aguardando Docs',
  em_andamento: 'Em Andamento',
  aguardando_taxas: 'Aguardando Taxas',
  finalizado: 'Finalizado',
  cancelado: 'Cancelado',
  pendente: 'Pendente',
  pago: 'Pago',
  vencido: 'Vencido',
};
const status = (s) => STATUS[s] || s;
const numeroProcesso = (p) => p.numero || p.id.slice(-6).toUpperCase();
const servicosDoProcesso = (p, servicoMap) => {
  const ids = p.tipo_servico_ids?.length ? p.tipo_servico_ids : [p.tipo_servico_id].filter(Boolean);
  return ids.map((id) => servicoMap[id]).filter(Boolean).join(', ') || p.servico_descricao;
};

export const exportarClientes = (clientes) => exportarPlanilha({
  arquivo: 'clientes.xlsx',
  aba: 'Clientes',
  linhas: clientes,
  colunas: [
    { titulo: 'Nome', valor: (c) => c.nome },
    { titulo: 'CPF/CNPJ', valor: (c) => mascararCpf(c.cpf_cnpj) },
    { titulo: 'Telefone', valor: (c) => c.telefone },
    { titulo: 'E-mail', valor: (c) => c.email },
    { titulo: 'Endereço', valor: (c) => c.endereco },
    { titulo: 'Observações', valor: (c) => c.observacoes },
  ],
});

export const exportarVeiculos = (veiculos, clienteMap) => exportarPlanilha({
  arquivo: 'veiculos.xlsx',
  aba: 'Veículos',
  linhas: veiculos,
  colunas: [
    { titulo: 'Placa', valor: (v) => v.placa },
    { titulo: 'Marca', valor: (v) => v.marca },
    { titulo: 'Modelo', valor: (v) => v.modelo },
    { titulo: 'Ano', tipo: 'numero', valor: (v) => v.ano },
    { titulo: 'Cor', valor: (v) => v.cor },
    { titulo: 'RENAVAM', valor: (v) => v.renavam },
    { titulo: 'Chassi', valor: (v) => v.chassi },
    { titulo: 'Cliente', valor: (v) => clienteMap[v.cliente_id] },
  ],
});

const colunasProcesso = (clienteMap, servicoMap) => [
  { titulo: 'Número', valor: (p) => numeroProcesso(p) },
  { titulo: 'Cliente', valor: (p) => clienteMap[p.cliente_id] || p.nome_cliente },
  { titulo: 'Serviço', valor: (p) => servicosDoProcesso(p, servicoMap) },
  { titulo: 'Placa', valor: (p) => p.placa_veiculo },
  { titulo: 'Status', valor: (p) => status(p.status) },
  { titulo: 'Valor', tipo: 'moeda', valor: (p) => p.valor_cobrado },
  { titulo: 'Prazo', tipo: 'data', valor: (p) => p.prazo_estimado },
];

export const exportarProcessos = (processos, clienteMap, servicoMap) => exportarPlanilha({
  arquivo: 'processos.xlsx', aba: 'Processos', linhas: processos, colunas: colunasProcesso(clienteMap, servicoMap),
});

export const exportarRelatorio = (processos, clienteMap, servicoMap) => exportarPlanilha({
  arquivo: 'relatorio.xlsx', aba: 'Relatório', linhas: processos, colunas: colunasProcesso(clienteMap, servicoMap),
});

// ---------- PDFs de listas ----------
const data = (d) => (d ? String(d).slice(0, 10).split('-').reverse().join('/') : '');
const brl = (n) => (n || n === 0 ? formatarBRL(n) : '');

function pdfProcessos(titulo, arquivo, processos, clienteMap, servicoMap) {
  const total = processos.reduce((a, p) => a + (p.valor_cobrado || 0), 0);
  const ativos = processos.filter((p) => !['finalizado', 'cancelado'].includes(p.status)).length;
  return gerarPdfLista({
    titulo, arquivo, linhas: processos,
    resumo: [
      { rotulo: 'Total de processos', valor: processos.length },
      { rotulo: 'Em aberto', valor: ativos },
      { rotulo: 'Finalizados', valor: processos.filter((p) => p.status === 'finalizado').length },
      { rotulo: 'Valor total', valor: formatarBRL(total) },
    ],
    colunas: [
      { titulo: 'Número', peso: 0.85, destaque: true, valor: (p) => `#${numeroProcesso(p)}` },
      { titulo: 'Cliente', peso: 1.5, valor: (p) => clienteMap[p.cliente_id] || p.nome_cliente },
      { titulo: 'Serviço', peso: 2, valor: (p) => servicosDoProcesso(p, servicoMap) },
      { titulo: 'Status', peso: 1.25, status: true, valor: (p) => status(p.status) },
      { titulo: 'Prazo', peso: 0.8, valor: (p) => data(p.prazo_estimado) },
      { titulo: 'Valor', peso: 1, alinhar: 'right', valor: (p) => brl(p.valor_cobrado), somar: (p) => p.valor_cobrado, formatar: formatarBRL },
    ],
  });
}

export const pdfListaProcessos = (processos, clienteMap, servicoMap) =>
  pdfProcessos('Lista de Processos', 'processos.pdf', processos, clienteMap, servicoMap);

export const pdfRelatorioProcessos = (processos, clienteMap, servicoMap) =>
  pdfProcessos('Relatório de Processos', 'relatorio.pdf', processos, clienteMap, servicoMap);

export const pdfListaClientes = (clientes) => gerarPdfLista({
  titulo: 'Lista de Clientes', arquivo: 'clientes.pdf', linhas: clientes,
  resumo: [{ rotulo: 'Clientes', valor: clientes.length }],
  colunas: [
    { titulo: 'Nome', peso: 1.6, destaque: true, valor: (c) => c.nome },
    { titulo: 'Telefone', peso: 1, valor: (c) => c.telefone },
    { titulo: 'E-mail', peso: 1.6, valor: (c) => c.email },
    { titulo: 'Endereço', peso: 1.6, valor: (c) => c.endereco },
  ],
});

export const pdfFinanceiro = (cobrancas, clienteMap, processoMap, taxaMap) => {
  const taxa = (c) => { const p = processoMap[c.processo_id]; return p ? (taxaMap[p.tipo_servico_id] || 0) : 0; };
  const soma = (fn) => cobrancas.reduce((a, c) => a + fn(c), 0);
  return gerarPdfLista({
    titulo: 'Relatório Financeiro', arquivo: 'financeiro.pdf', linhas: cobrancas,
    resumo: [
      { rotulo: 'Total cobrado', valor: formatarBRL(soma((c) => c.valor || 0)) },
      { rotulo: 'Recebido', valor: formatarBRL(soma((c) => (c.status === 'pago' ? c.valor || 0 : 0))) },
      { rotulo: 'A receber', valor: formatarBRL(soma((c) => (['pendente', 'vencido'].includes(c.status) ? c.valor || 0 : 0))) },
      { rotulo: 'Lucro líquido', valor: formatarBRL(soma((c) => (c.valor || 0) - taxa(c))) },
    ],
    colunas: [
      { titulo: 'Cliente', peso: 1.3, destaque: true, valor: (c) => clienteMap[c.cliente_id] },
      { titulo: 'Descrição', peso: 1.6, valor: (c) => c.descricao },
      { titulo: 'Vencimento', peso: 0.9, valor: (c) => data(c.vencimento) },
      { titulo: 'Status', peso: 1, status: true, valor: (c) => status(c.status) },
      { titulo: 'Valor', peso: 0.95, alinhar: 'right', valor: (c) => brl(c.valor), somar: (c) => c.valor, formatar: formatarBRL },
      { titulo: 'Lucro', peso: 0.95, alinhar: 'right', valor: (c) => formatarBRL((c.valor || 0) - taxa(c)), somar: (c) => (c.valor || 0) - taxa(c), formatar: formatarBRL },
    ],
  });
};

export const exportarFinanceiro = (cobrancas, clienteMap, processoMap, taxaMap) => {
  const taxa = (c) => {
    const proc = processoMap[c.processo_id];
    return proc ? (taxaMap[proc.tipo_servico_id] || 0) : 0;
  };
  return exportarPlanilha({
    arquivo: 'financeiro.xlsx',
    aba: 'Financeiro',
    linhas: cobrancas,
    colunas: [
      { titulo: 'Cliente', valor: (c) => clienteMap[c.cliente_id] },
      { titulo: 'Descrição', valor: (c) => c.descricao },
      { titulo: 'Valor', tipo: 'moeda', valor: (c) => c.valor },
      { titulo: 'Taxa operacional', tipo: 'moeda', valor: (c) => taxa(c) },
      { titulo: 'Lucro líquido', tipo: 'moeda', valor: (c) => (c.valor || 0) - taxa(c) },
      { titulo: 'Status', valor: (c) => status(c.status) },
      { titulo: 'Vencimento', tipo: 'data', valor: (c) => c.vencimento },
      { titulo: 'Pago em', tipo: 'data', valor: (c) => c.data_pagamento },
    ],
  });
};