import { base44 } from '@/api/base44Client';
import { format } from 'date-fns';
import { applyMapping } from '@/utils/csvParser';
import { LIMITE_LINHAS_IMPORTACAO, tituloCampo } from '@/utils/camposImportacao';
import { validarLinha, chaveExistente } from '@/utils/validacaoImportacao';

const LOTE = 500;
const lotes = (arr) => Array.from({ length: Math.ceil(arr.length / LOTE) }, (_, i) => arr.slice(i * LOTE, (i + 1) * LOTE));

// Valida todas as linhas e marca duplicados (na própria planilha e já cadastrados).
export async function prepararImportacao({ entidade, config, rows, mapping }) {
  if (rows.length > LIMITE_LINHAS_IMPORTACAO) {
    throw new Error(`A planilha tem ${rows.length} linhas. O limite é ${LIMITE_LINHAS_IMPORTACAO} por importação. Divida o arquivo.`);
  }
  const mapeadas = applyMapping(rows, mapping);
  const linhas = mapeadas.map((m, i) => ({ linha: rows[i].__linha, bruta: rows[i], ...validarLinha(m, config) }));

  const campo = config.chaveDuplicado;
  if (campo) {
    const vistas = {};
    linhas.forEach((l) => {
      if (!l.chave || l.erros.length) return;
      if (vistas[l.chave]) l.erros.push({ campo, valor: l.dados[campo], problema: `Duplicado na planilha (mesmo ${tituloCampo(campo)} da linha ${vistas[l.chave]})` });
      else vistas[l.chave] = l.linha;
    });
    const existentes = await base44.entities[entidade].list('-created_date', 5000);
    const porChave = {};
    existentes.forEach((r) => { const k = chaveExistente(campo, r[campo]); if (k) porChave[k] = r.id; });
    linhas.forEach((l) => { if (l.chave && !l.erros.length && porChave[l.chave]) l.existenteId = porChave[l.chave]; });
  }
  return linhas;
}

async function vincularRelacionamentos(entidade, registros) {
  if (entidade === 'Processo') {
    const STATUS_MAP = { concluido: 'finalizado', concluida: 'finalizado', cancelada: 'cancelado', pendente: 'aguardando_docs' };
    registros.forEach(({ dados, bruta }) => {
      const rawId = bruta.id || bruta.Id || bruta.ID;
      if (rawId && !dados.servico_id) dados.servico_id = rawId;
      if (dados.status && STATUS_MAP[dados.status]) dados.status = STATUS_MAP[dados.status];
    });
  }
  if (entidade === 'Documento') {
    const processos = await base44.entities.Processo.list('-created_date', 2000);
    const porServicoId = {};
    const porClienteId = {};
    processos.forEach((p) => {
      if (p.servico_id) porServicoId[p.servico_id] = p;
      if (p.cliente_id) porClienteId[p.cliente_id] = p;
    });
    registros.forEach(({ dados: r }) => {
      const proc = porServicoId[r.servico_id] || porClienteId[r.cliente_id];
      if (!proc) return;
      r.processo_id = proc.id;
      if (proc.cliente_id) r.cliente_id = proc.cliente_id;
      if (proc.nome_cliente) r.nome_cliente = proc.nome_cliente;
    });
  }
  if (['Processo', 'Documento'].includes(entidade)) {
    const clientes = await base44.entities.Cliente.list('-created_date', 5000);
    const porId = new Set(clientes.map((c) => c.id));
    const porNome = Object.fromEntries(clientes.filter((c) => c.nome).map((c) => [c.nome.trim().toLowerCase(), c.id]));
    registros.forEach(({ dados: r }) => {
      const match = r.nome_cliente && porNome[r.nome_cliente.trim().toLowerCase()];
      if (match) r.cliente_id = match;
      if (r.cliente_id && !porId.has(r.cliente_id)) delete r.cliente_id;
    });
  }
}

function cobrancasDosProcessos(criados, dadosLote) {
  return criados.flatMap((p, idx) => {
    const row = dadosLote[idx];
    const valorTotal = row.valor_total || row.valor_cobrado;
    if (!valorTotal || valorTotal <= 0) return [];
    const valorPago = row.valor_pago || 0;
    const jaPago = valorPago >= valorTotal;
    return [{
      processo_id: p.id,
      cliente_id: p.cliente_id || '',
      descricao: `Processo #${p.numero || p.id.slice(-6).toUpperCase()}`,
      valor: valorTotal,
      valor_pago: jaPago ? valorTotal : (valorPago > 0 ? valorPago : undefined),
      vencimento: row.data_servico || undefined,
      status: jaPago || row.status === 'finalizado' ? 'pago' : 'pendente',
      data_pagamento: jaPago ? (row.data_servico || format(new Date(), 'yyyy-MM-dd')) : undefined,
    }];
  });
}

// Identificador da operação de importação. Fica na sessão para que um reenvio
// após recarregar a página retome o mesmo lote em vez de duplicar registros.
const LOTE_TTL_MS = 2 * 60 * 60 * 1000;

function obterLoteId(entidade) {
  const chave = `sec006:lote:${entidade}`;
  try {
    const salvo = JSON.parse(sessionStorage.getItem(chave) || 'null');
    if (salvo?.id && Date.now() - salvo.em < LOTE_TTL_MS) return salvo.id;
  } catch { /* sessionStorage indisponível */ }
  const id = crypto.randomUUID().replace(/-/g, '').slice(0, 24);
  try { sessionStorage.setItem(chave, JSON.stringify({ id, em: Date.now() })); } catch { /* sessionStorage indisponível */ }
  return id;
}

function limparLoteId(entidade) {
  try { sessionStorage.removeItem(`sec006:lote:${entidade}`); } catch { /* sessionStorage indisponível */ }
}

// Lote derivado e determinístico (24 hex) para as cobranças da mesma importação.
async function derivarLoteId(texto) {
  const buffer = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto));
  return Array.from(new Uint8Array(buffer)).map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 24);
}

// Toda gravação da importação passa pela função salvarRegistro, que valida os
// vínculos de todos os registros antes de gravar. Lote inválido não grava nada
// e devolve as linhas recusadas. O lote_id permite retomar sem duplicar.
async function gravarLote(entidade, registros, loteId) {
  let resposta;
  try {
    resposta = await base44.functions.invoke('salvarRegistro', { entidade, operacao: 'lote', lote_id: loteId, registros });
  } catch (e) {
    const data = e?.response?.data || {};
    if (Array.isArray(data.invalidos) && data.invalidos.length) {
      const detalhe = data.invalidos
        .slice(0, 5)
        .map((i) => {
          const linha = registros[i.indice]?.linha;
          return `${linha ? `linha ${linha}` : `registro ${i.indice + 1}`}: ${i.erro}`;
        })
        .join(' • ');
      throw new Error(`${data.error || 'Importação recusada.'} ${detalhe}`);
    }
    throw new Error(data.error || e?.message || 'Não foi possível gravar o lote.');
  }
  return resposta.data?.registros || [];
}

// acaoDuplicados: 'atualizar' | 'ignorar' para linhas que já existem no sistema
export async function executarImportacao({ entidade, linhas, acaoDuplicados }) {
  const validas = linhas.filter((l) => !l.erros.length);
  const novos = validas.filter((l) => !l.existenteId);
  const atualizar = acaoDuplicados === 'atualizar' ? validas.filter((l) => l.existenteId) : [];

  await vincularRelacionamentos(entidade, novos);

  const loteId = obterLoteId(entidade);
  const loteCobrancas = await derivarLoteId(`cob:${loteId}`);
  let indice = 0;
  let indiceCobranca = 0;

  for (const lote of lotes(novos)) {
    const registros = lote.map((l, i) => ({ indice: indice + i, dados: l.dados, linha: l.linha }));
    indice += lote.length;
    const criados = await gravarLote(entidade, registros, loteId);
    if (entidade === 'Processo' && Array.isArray(criados)) {
      const cobrancas = cobrancasDosProcessos(criados, lote.map((l) => l.dados));
      if (cobrancas.length) {
        const registrosCobranca = cobrancas.map((c, i) => ({ indice: indiceCobranca + i, dados: c }));
        indiceCobranca += cobrancas.length;
        await gravarLote('Cobranca', registrosCobranca, loteCobrancas);
      }
    }
  }
  for (const lote of lotes(atualizar)) {
    await gravarLote(entidade, lote.map((l) => ({ id: l.existenteId, dados: l.dados, linha: l.linha })), loteId);
  }
  limparLoteId(entidade);
  return {
    criados: novos.length,
    atualizados: atualizar.length,
    ignorados: validas.length - novos.length - atualizar.length,
    comErro: linhas.length - validas.length,
  };
}