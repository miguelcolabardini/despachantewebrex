// Integridade dos vínculos entre as entidades operacionais.
// Fonte única das regras aplicadas pela função salvarRegistro antes de gravar.
// Nada aqui escreve: as funções apenas carregam registros e devolvem erro ou { ok }.

const ID_VALIDO = /^[0-9a-f]{24}$/i;

export const ENTIDADES_SUPORTADAS = ['Processo', 'Cobranca', 'Documento', 'Veiculo', 'AssinaturaDocumento'];

// Operações aceitas por entidade. Assinatura só é criada pelo app (a assinatura
// em si é gravada por portalAssinarDocumento, com service role).
export const OPERACOES_POR_ENTIDADE = {
  Processo: ['create', 'update'],
  Cobranca: ['create', 'update'],
  Documento: ['create', 'update'],
  Veiculo: ['create', 'update'],
  AssinaturaDocumento: ['create'],
};

// Campos que o frontend pode gravar em cada entidade.
const CAMPOS_POR_ENTIDADE = {
  Processo: [
    'numero', 'cliente_id', 'nome_cliente', 'veiculo_id', 'servico_id', 'tipo_servico_id',
    'tipo_servico_ids', 'servico_descricao', 'responsavel_id', 'status', 'prazo_estimado',
    'data_servico', 'valor_cobrado', 'desconto', 'valor_pago', 'valor_total',
    'placa_veiculo', 'nome_veiculo', 'observacoes', 'historico', 'documentos',
  ],
  Cobranca: [
    'processo_id', 'cliente_id', 'descricao', 'valor', 'valor_pago', 'vencimento',
    'status', 'data_pagamento', 'observacoes',
  ],
  Documento: [
    'processo_id', 'servico_id', 'cliente_id', 'nome_cliente', 'nome', 'tipo', 'file_url',
    'tamanho_kb', 'observacoes', 'status', 'obrigatorio', 'solicitado_em', 'enviado_em',
    'validado_em', 'validado_por', 'motivo_rejeicao',
  ],
  Veiculo: ['cliente_id', 'placa', 'renavam', 'chassi', 'ano', 'modelo', 'marca', 'cor', 'observacoes'],
  AssinaturaDocumento: [
    'documento_id', 'processo_id', 'cliente_id', 'status', 'assinado_em', 'ip_assinatura',
    'nome_assinante', 'cpf_assinante', 'evidencia',
  ],
};

// Campos gravados exclusivamente pelo servidor (Drive, portal, auditoria de cliente).
const CAMPOS_DO_SERVIDOR = [
  'created_by_id', 'created_by', 'id', 'created_date', 'updated_date',
  'drive_file_id', 'drive_conta_email', 'drive_permission_id', 'estado_compartilhamento',
  'compartilhado_em', 'revogado_em', 'drive_status_motivo', 'drive_verificado_em',
  'portal_token', 'portal_token_expira_em',
  'ultima_alteracao_por_id', 'ultima_alteracao_por_nome', 'ultima_alteracao_em',
];

export function ehIdValido(valor) {
  return typeof valor === 'string' && ID_VALIDO.test(valor);
}

export function erro(mensagem, status = 400) {
  return { erro: mensagem, status };
}

// Mantém apenas os campos permitidos e recusa os campos exclusivos do servidor.
// empresa_id é ignorado aqui: quem decide a empresa é a função, a partir da sessão.
export function filtrarCampos(entidade, dados) {
  const permitidos = CAMPOS_POR_ENTIDADE[entidade] || [];
  const limpos = {};
  for (const [campo, valor] of Object.entries(dados || {})) {
    if (campo === 'empresa_id') continue;
    if (CAMPOS_DO_SERVIDOR.includes(campo)) {
      return erro(`O campo "${campo}" é gravado apenas pelo servidor.`, 403);
    }
    if (permitidos.includes(campo)) limpos[campo] = valor;
  }
  return { dados: limpos };
}

// Carrega registros por id em blocos, uma consulta por conjunto.
export async function carregarPorIds(sdk, entidade, ids) {
  const unicos = [...new Set((ids || []).filter(ehIdValido))];
  const mapa = new Map();
  for (let i = 0; i < unicos.length; i += 100) {
    const grupo = unicos.slice(i, i + 100);
    const achados = await sdk.entities[entidade].filter({ id: { $in: grupo } });
    (achados || []).forEach((r) => mapa.set(r.id, r));
  }
  return mapa;
}

// Quais registros precisam ser carregados para validar esta gravação.
export function idsParaCarregar(entidade, dados, existente) {
  const efetivo = { ...(existente || {}), ...(dados || {}) };
  const refs = { Cliente: [], Processo: [], Veiculo: [], TipoServico: [], Documento: [] };
  const push = (chave, valor) => { if (typeof valor === 'string' && valor) refs[chave].push(valor); };

  if (entidade === 'Processo') {
    push('Cliente', efetivo.cliente_id);
    push('Veiculo', efetivo.veiculo_id);
    push('TipoServico', efetivo.tipo_servico_id);
    (Array.isArray(efetivo.tipo_servico_ids) ? efetivo.tipo_servico_ids : []).forEach((v) => push('TipoServico', v));
  }
  if (entidade === 'Cobranca') {
    push('Processo', efetivo.processo_id);
    push('Cliente', efetivo.cliente_id);
  }
  if (entidade === 'Documento') {
    push('Processo', efetivo.processo_id);
    push('Cliente', efetivo.cliente_id);
  }
  if (entidade === 'Veiculo') {
    push('Cliente', efetivo.cliente_id);
  }
  if (entidade === 'AssinaturaDocumento') {
    push('Documento', efetivo.documento_id);
    push('Processo', efetivo.processo_id);
    push('Cliente', efetivo.cliente_id);
  }
  return refs;
}

export async function carregarMapas(sdk, refs) {
  const entradas = await Promise.all(
    Object.entries(refs).map(async ([entidade, ids]) => [entidade, await carregarPorIds(sdk, entidade, ids)])
  );
  return Object.fromEntries(entradas);
}

// Junta as referências de vários registros (lote) antes de carregar tudo de uma vez.
export function somarRefs(listaDeRefs) {
  const total = { Cliente: [], Processo: [], Veiculo: [], TipoServico: [], Documento: [] };
  listaDeRefs.forEach((refs) => {
    Object.entries(refs || {}).forEach(([entidade, ids]) => {
      if (!total[entidade]) total[entidade] = [];
      total[entidade].push(...(ids || []));
    });
  });
  return total;
}

// Referência que precisa existir e pertencer à empresa.
function conferir(mapas, entidade, id, empresaId, rotulo) {
  if (!ehIdValido(id)) return erro(`ID de ${rotulo.toLowerCase()} inválido.`);
  const registro = mapas[entidade]?.get(id);
  if (!registro) return erro(`${rotulo} não encontrado.`, 404);
  if ((registro.empresa_id || '') !== empresaId) return erro(`${rotulo} pertence a outra empresa.`, 404);
  return { registro };
}

// Valida somente os vínculos que a gravação toca. Atualizações parciais
// (ex.: só a placa) não são bloqueadas por vínculos antigos que não mudaram.
export function validarRegistro({ entidade, dados, existente, empresaId, mapas }) {
  const tocou = (campo) => Object.prototype.hasOwnProperty.call(dados || {}, campo);
  const efetivo = { ...(existente || {}), ...(dados || {}) };

  if (entidade === 'Veiculo') {
    if (!efetivo.cliente_id) return erro('Informe o cliente do veículo.');
    const cliente = conferir(mapas, 'Cliente', efetivo.cliente_id, empresaId, 'Cliente');
    if (cliente.erro) return cliente;
    return { ok: true };
  }

  if (entidade === 'Processo') {
    const mexeEmVinculo = tocou('cliente_id') || tocou('veiculo_id')
      || tocou('tipo_servico_id') || tocou('tipo_servico_ids');
    if (!mexeEmVinculo) return { ok: true };

    let cliente = null;
    if (efetivo.cliente_id) {
      const c = conferir(mapas, 'Cliente', efetivo.cliente_id, empresaId, 'Cliente');
      if (c.erro) return c;
      cliente = c.registro;
    }

    if (efetivo.veiculo_id) {
      const v = conferir(mapas, 'Veiculo', efetivo.veiculo_id, empresaId, 'Veículo');
      if (v.erro) return v;
      if (cliente && v.registro.cliente_id && v.registro.cliente_id !== cliente.id) {
        return erro('O veículo informado pertence a outro cliente.');
      }
    }

    if (efetivo.tipo_servico_id) {
      const t = conferir(mapas, 'TipoServico', efetivo.tipo_servico_id, empresaId, 'Tipo de serviço');
      if (t.erro) return t;
    }

    const ids = Array.isArray(efetivo.tipo_servico_ids) ? efetivo.tipo_servico_ids : [];
    for (const id of ids) {
      const t = conferir(mapas, 'TipoServico', id, empresaId, 'Tipo de serviço');
      if (t.erro) return t;
    }
    return { ok: true };
  }

  if (entidade === 'Cobranca') {
    if (!tocou('processo_id') && !tocou('cliente_id')) return { ok: true };

    let processo = null;
    if (efetivo.processo_id) {
      const p = conferir(mapas, 'Processo', efetivo.processo_id, empresaId, 'Processo');
      if (p.erro) return p;
      processo = p.registro;
    }

    if (efetivo.cliente_id) {
      const c = conferir(mapas, 'Cliente', efetivo.cliente_id, empresaId, 'Cliente');
      if (c.erro) return c;
      if (processo && processo.cliente_id && c.registro.id !== processo.cliente_id) {
        return erro('O cliente da cobrança não é o cliente do processo.');
      }
    }
    return { ok: true };
  }

  if (entidade === 'Documento') {
    if (!tocou('processo_id') && !tocou('cliente_id')) return { ok: true };

    let processo = null;
    if (efetivo.processo_id) {
      const p = conferir(mapas, 'Processo', efetivo.processo_id, empresaId, 'Processo');
      if (p.erro) return p;
      processo = p.registro;
    }

    if (efetivo.cliente_id) {
      const c = conferir(mapas, 'Cliente', efetivo.cliente_id, empresaId, 'Cliente');
      if (c.erro) return c;
      if (processo && processo.cliente_id && c.registro.id !== processo.cliente_id) {
        return erro('O cliente do documento não é o cliente do processo.');
      }
    }
    return { ok: true };
  }

  if (entidade === 'AssinaturaDocumento') {
    if (!efetivo.documento_id || !efetivo.processo_id || !efetivo.cliente_id) {
      return erro('A assinatura exige documento, processo e cliente.');
    }
    const documento = conferir(mapas, 'Documento', efetivo.documento_id, empresaId, 'Documento');
    if (documento.erro) return documento;
    const processo = conferir(mapas, 'Processo', efetivo.processo_id, empresaId, 'Processo');
    if (processo.erro) return processo;
    const cliente = conferir(mapas, 'Cliente', efetivo.cliente_id, empresaId, 'Cliente');
    if (cliente.erro) return cliente;

    if (documento.registro.processo_id && documento.registro.processo_id !== processo.registro.id) {
      return erro('O documento pertence a outro processo.');
    }
    if (processo.registro.cliente_id && cliente.registro.id !== processo.registro.cliente_id) {
      return erro('O cliente da assinatura não é o cliente do processo.');
    }
    return { ok: true };
  }

  return erro('Entidade não suportada.');
}