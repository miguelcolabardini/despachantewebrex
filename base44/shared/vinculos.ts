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
// servico_id é campo legado (id do processo/serviço no sistema anterior), usado
// apenas para vincular documentos e cobranças na importação. NÃO é referência
// para TipoServico e por isso não é validado como vínculo.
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
    'motivo_rejeicao',
  ],
  Veiculo: ['cliente_id', 'placa', 'renavam', 'chassi', 'ano', 'modelo', 'marca', 'cor', 'observacoes'],
  // A conclusão da assinatura (status, assinado_em, ip, nome, cpf e evidência)
  // é gravada apenas por portalAssinarDocumento, com service role.
  AssinaturaDocumento: ['documento_id', 'processo_id', 'cliente_id'],
};

// Campos gravados exclusivamente pelo servidor em qualquer entidade.
const CAMPOS_DO_SERVIDOR = [
  'created_by_id', 'created_by', 'id', 'created_date', 'updated_date',
  'drive_file_id', 'drive_conta_email', 'drive_permission_id', 'estado_compartilhamento',
  'compartilhado_em', 'revogado_em', 'drive_status_motivo', 'drive_verificado_em',
  'portal_token', 'portal_token_expira_em',
  'ultima_alteracao_por_id', 'ultima_alteracao_por_nome', 'ultima_alteracao_em',
  'lote_id', 'lote_indice', 'lote_hash',
];

// Campos gravados apenas pelo servidor em uma entidade específica.
// (status é campo normal nas demais entidades; aqui, só o portal conclui.)
const CAMPOS_DO_SERVIDOR_POR_ENTIDADE = {
  AssinaturaDocumento: [
    'status', 'assinado_em', 'ip_assinatura', 'nome_assinante', 'cpf_assinante', 'evidencia',
  ],
  // A validação do documento é registrada pelo servidor com o usuário da sessão.
  Documento: ['validado_em', 'validado_por'],
};

// Entidades que guardam a auditoria da última alteração.
export const ENTIDADES_COM_AUDITORIA = ['Processo', 'Cobranca', 'Documento', 'Veiculo'];

export function ehIdValido(valor) {
  return typeof valor === 'string' && ID_VALIDO.test(valor);
}

export function ehHashValido(valor) {
  return typeof valor === 'string' && /^[0-9a-f]{64}$/i.test(valor);
}

// Nome exibido na auditoria (nunca vem do payload: é o usuário da sessão).
export function nomeDoUsuario(user) {
  const nome = (user && (user.full_name || user.email)) || '';
  return String(nome).trim() || 'Não identificado';
}

// Auditoria gravada em toda criação e atualização das entidades operacionais.
// Fora da whitelist e do hash de idempotência: não entra no payload do frontend.
export function camposDeAuditoria(entidade, user, agora) {
  if (!ENTIDADES_COM_AUDITORIA.includes(entidade)) return {};
  return {
    ultima_alteracao_por_id: user?.id || '',
    ultima_alteracao_por_nome: nomeDoUsuario(user),
    ultima_alteracao_em: agora,
  };
}

// Aprovar, rejeitar ou informar motivo de rejeição são atos de aprovação.
export function ehAprovacaoDeDocumento(entidade, dados) {
  if (entidade !== 'Documento') return false;
  const status = dados?.status;
  if (status === 'aprovado' || status === 'rejeitado') return true;
  return Object.prototype.hasOwnProperty.call(dados || {}, 'motivo_rejeicao');
}

// validado_por/validado_em são gravados pelo servidor quando o status muda
// para aprovado ou rejeitado. Fora do hash: retry fiel continua com o mesmo hash.
export function camposDeValidacao(entidade, dados, user, agora) {
  if (entidade !== 'Documento') return {};
  const status = dados?.status;
  if (status !== 'aprovado' && status !== 'rejeitado') return {};
  return { validado_por: nomeDoUsuario(user), validado_em: agora };
}

export function erro(mensagem, status = 400) {
  return { erro: mensagem, status };
}

// Mantém apenas os campos permitidos e recusa os campos exclusivos do servidor.
// empresa_id é ignorado aqui: quem decide a empresa é a função, a partir da sessão.
export function filtrarCampos(entidade, dados) {
  const permitidos = CAMPOS_POR_ENTIDADE[entidade] || [];
  const exclusivos = [...CAMPOS_DO_SERVIDOR, ...(CAMPOS_DO_SERVIDOR_POR_ENTIDADE[entidade] || [])];
  const limpos = {};
  for (const [campo, valor] of Object.entries(dados || {})) {
    if (campo === 'empresa_id') continue;
    if (exclusivos.includes(campo)) {
      return erro(`O campo "${campo}" é gravado apenas pelo servidor.`, 403);
    }
    if (permitidos.includes(campo)) limpos[campo] = valor;
  }
  return { dados: limpos };
}

// Representação canônica: chaves ordenadas, vazios normalizados, sem campos
// gerados pelo servidor. Garante o mesmo hash para o mesmo conteúdo.
function canonico(valor) {
  if (valor === null || valor === undefined) return '';
  if (Array.isArray(valor)) return valor.map(canonico);
  if (typeof valor === 'object') {
    const saida = {};
    Object.keys(valor).sort().forEach((chave) => { saida[chave] = canonico(valor[chave]); });
    return saida;
  }
  return valor;
}

// SHA-256 completo (64 hex) do payload que será efetivamente gravado.
// Guardado no registro para reconhecer um retry fiel e recusar conteúdo diferente.
export async function hashDoPayload(entidade, dados) {
  const permitidos = CAMPOS_POR_ENTIDADE[entidade] || [];
  const base = {};
  Object.keys(dados || {}).sort().forEach((campo) => {
    if (permitidos.includes(campo)) base[campo] = canonico(dados[campo]);
  });
  const buffer = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(base)));
  return Array.from(new Uint8Array(buffer)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

// Agrupa registros de um lote por índice e aponta duplicidades.
// Duplicidade = mais de um registro para o mesmo lote_id + lote_indice,
// ou registro com lote_id e sem lote_indice.
export function agruparExistentesPorIndice(existentes) {
  const porIndice = new Map();
  const semIndice = [];
  (existentes || []).forEach((registro) => {
    const indice = registro.lote_indice;
    if (indice === null || indice === undefined) { semIndice.push(registro.id); return; }
    if (!porIndice.has(indice)) porIndice.set(indice, []);
    porIndice.get(indice).push(registro);
  });
  const duplicados = [];
  porIndice.forEach((lista, indice) => {
    if (lista.length > 1) duplicados.push({ lote_indice: indice, registros: lista.map((r) => r.id) });
  });
  if (semIndice.length > 0) duplicados.push({ lote_indice: null, registros: semIndice });
  return { porIndice, duplicados };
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
    // file_url vindo do frontend: vazio ou referência privada sempre; um link
    // http/https só é aceito se for exatamente o já gravado no registro.
    const url = dados?.file_url;
    if (existente && typeof url === 'string' && url && /^https?:\/\//i.test(url)
      && url !== (existente.file_url || '')) {
      return erro('O endereço do arquivo não pode ser trocado por outro link.');
    }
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
    if (documento.registro.cliente_id && documento.registro.cliente_id !== cliente.registro.id) {
      return erro('O documento pertence a outro cliente.');
    }
    if (processo.registro.cliente_id && cliente.registro.id !== processo.registro.cliente_id) {
      return erro('O cliente da assinatura não é o cliente do processo.');
    }
    return { ok: true };
  }

  return erro('Entidade não suportada.');
}