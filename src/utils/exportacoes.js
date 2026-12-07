import { exportarPlanilha, mascararCpf } from '@/utils/planilhaExcel';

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