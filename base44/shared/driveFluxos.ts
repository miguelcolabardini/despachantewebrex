// Fluxos de compartilhamento, revogação, vínculo, exclusão e lista de links do Drive.
// Recebem um contexto (sdk de serviço, usuário, empresa, fetch, token) para permitir testes simulados.
import { ehAdministradorDaEmpresa } from './seguranca.ts';
import {
  emRisco, ESTADOS_RISCO, contaConectada, obterArquivo, listarPermissoesPublicas,
  criarPermissaoPublica, revogarPublico, classificarFalha,
} from './driveApi.ts';

export const MENSAGENS = {
  sem_conexao: 'Conecte o Google Drive para concluir esta operação.',
  sem_acesso_conta: 'Este arquivo está em outra conta Google. Conecte a conta usada no envio ou peça a essa pessoa para desativar o link.',
  arquivo_nao_encontrado: 'O arquivo não foi encontrado no Google Drive da conta conectada. Confira diretamente no Google Drive.',
  permissao_publica_ainda_existe: 'O Google Drive ainda mostra o link público ativo. Tente novamente.',
  permissoes_nao_verificadas: 'Não foi possível confirmar a desativação do link. Tente novamente em instantes.',
  confirmacao_indisponivel: 'Não foi possível confirmar a desativação do link. Tente novamente em instantes.',
  erro_google: 'Não foi possível confirmar a desativação do link. Tente novamente em instantes.',
  falha_persistencia: 'O sistema não conseguiu atualizar o registro do documento. Tente novamente.',
  sem_identificador_drive: 'Este documento não tem vínculo com o Google Drive do sistema. Revise o compartilhamento diretamente no Google Drive.',
};

export function mensagemMotivo(motivo, doc) {
  const base = MENSAGENS[motivo] || MENSAGENS.erro_google;
  return motivo === 'sem_acesso_conta' && doc?.drive_conta_email ? `${base} Conta do envio: ${doc.drive_conta_email}.` : base;
}

// Auditoria: nunca grava conteúdo, tokens ou documentos pessoais. Falha de gravação é sinalizada.
export function criarLogger(sdk, empresaId, user) {
  let falhas = 0;
  const log = async ({ acao, status = 'sucesso', documentoId = '', resultado = '', motivo = '' }) => {
    try {
      await sdk.entities.LogIntegracao.create({
        empresa_id: empresaId,
        integration_type: 'googledrive',
        acao,
        status,
        entidade: 'Documento',
        registro_id: documentoId,
        data_evento: new Date().toISOString(),
        detalhes: [`resultado=${resultado}`, motivo && `motivo=${motivo}`, `usuario_id=${user.id}`, `usuario=${user.email}`].filter(Boolean).join('; '),
      });
      return true;
    } catch (e) {
      falhas++;
      console.error('[ALERTA_AUDITORIA] driveDocumento: LogIntegracao não gravado', acao, documentoId, e?.message || e);
      return false;
    }
  };
  log.ok = () => falhas === 0;
  return log;
}

export function criarContexto({ sdk, user, empresaId, fetchFn, obterToken, log }) {
  let token;
  let conta;
  const ctx = {
    sdk, user, empresaId, fetchFn,
    log: log || criarLogger(sdk, empresaId, user),
    async token() { if (token === undefined) token = (await obterToken()) || null; return token; },
    async conta() { if (conta === undefined) { const t = await ctx.token(); conta = t ? await contaConectada(fetchFn, t) : ''; } return conta; },
  };
  return ctx;
}

// ===== Permissões internas =====
export function mesmaEmpresa(user, empresaId, doc) {
  return user.role === 'super_admin' || (!!doc.empresa_id && doc.empresa_id === empresaId);
}
export function podeCompartilhar(user, empresaId, doc) {
  return mesmaEmpresa(user, empresaId, doc) && (user.role === 'super_admin' || ehAdministradorDaEmpresa(user) || doc.created_by_id === user.id);
}
// Revogar protege o cliente: qualquer usuário da própria empresa pode tentar.
export const podeRevogar = mesmaEmpresa;
// Espelha a regra de exclusão da entidade: dono da empresa ou quem criou o registro.
export function podeExcluir(user, empresaId, doc) {
  return user.role === 'super_admin' || (doc.empresa_id === empresaId && (doc.empresa_id === user.id || doc.created_by_id === user.id));
}

// Grava e relê o registro para confirmar a persistência (null, vazio e ausente não são presumidos iguais).
export async function gravarEstado(sdk, docId, dados, verificar = ['estado_compartilhamento']) {
  try {
    await sdk.entities.Documento.update(docId, dados);
    const r = await sdk.entities.Documento.get(docId);
    return verificar.every((k) => !(k in dados) || (r[k] ?? null) === (dados[k] ?? null));
  } catch (e) {
    console.error('[driveDocumento] falha de persistência', docId, e?.message || e);
    return false;
  }
}

async function negar(ctx, doc, operacao) {
  await ctx.log({ acao: 'acesso_negado', status: 'erro', documentoId: doc.id, resultado: 'negado', motivo: operacao });
  return { http: 403, sucesso: false, resultado: 'negado', error: 'Acesso negado.' };
}

async function semConexao(ctx, doc, operacao) {
  await ctx.log({ acao: 'sem_conexao_google', status: 'erro', documentoId: doc?.id || '', resultado: 'falhou', motivo: operacao });
}

export async function carregarDocumento(ctx, id) {
  if (!id) return null;
  return ctx.sdk.entities.Documento.get(id).catch((e) => (e.status === 404 ? null : Promise.reject(e)));
}

// ===== Compartilhar =====
export async function compartilhar(ctx, doc) {
  const { sdk, user, empresaId } = ctx;
  if (!podeCompartilhar(user, empresaId, doc)) return negar(ctx, doc, 'compartilhar');
  if (!doc.drive_file_id) return { http: 400, sucesso: false, error: 'Este documento não foi enviado pelo Google Drive do sistema.' };
  if (doc.estado_compartilhamento === 'compartilhado') return { sucesso: true, resultado: 'ja_compartilhado', file_url: doc.file_url };
  if (emRisco(doc)) return { http: 409, sucesso: false, resultado: 'pendente', error: 'Há uma desativação de link pendente para este documento. Desative o link antes de gerar outro.' };

  await ctx.log({ acao: 'compartilhar_solicitado', status: 'aviso', documentoId: doc.id, resultado: 'solicitado' });
  const token = await ctx.token();
  if (!token) { await semConexao(ctx, doc, 'compartilhar'); return { sucesso: false, resultado: 'sem_conexao', mensagem: MENSAGENS.sem_conexao }; }

  // Marca como compartilhado ANTES de abrir o link: se algo falhar depois, o documento continua sob controle.
  const agora = new Date().toISOString();
  const marcado = await gravarEstado(sdk, doc.id, { estado_compartilhamento: 'compartilhado', compartilhado_em: agora, drive_status_motivo: 'compartilhamento_em_andamento', drive_verificado_em: agora });
  if (!marcado) {
    await ctx.log({ acao: 'compartilhar_falha', status: 'erro', documentoId: doc.id, resultado: 'falhou', motivo: 'falha_persistencia' });
    return { sucesso: false, resultado: 'falhou', motivo: 'falha_persistencia', mensagem: 'Não foi possível registrar o compartilhamento. Nenhum link foi criado.' };
  }

  const r = await criarPermissaoPublica(ctx.fetchFn, token, doc.drive_file_id);
  if (!r.ok) {
    const motivo = classificarFalha(r.status, await ctx.conta(), doc.drive_conta_email);
    const v = await listarPermissoesPublicas(ctx.fetchFn, token, doc.drive_file_id);
    if (v.ok && v.ids.length === 0) {
      await gravarEstado(sdk, doc.id, { estado_compartilhamento: 'privado', compartilhado_em: null, drive_status_motivo: motivo });
    } else {
      await gravarEstado(sdk, doc.id, { estado_compartilhamento: 'erro_revogacao', drive_status_motivo: 'estado_nao_confirmado' });
    }
    await ctx.log({ acao: 'compartilhar_falha', status: 'erro', documentoId: doc.id, resultado: 'falhou', motivo });
    return { sucesso: false, resultado: 'falhou', motivo, mensagem: motivo === 'sem_acesso_conta' ? mensagemMotivo(motivo, doc) : 'Não foi possível gerar o link. Tente novamente.' };
  }

  const idGravado = await gravarEstado(sdk, doc.id, { drive_permission_id: r.id, drive_status_motivo: '' }, ['drive_permission_id']);
  await ctx.log({ acao: 'compartilhar_concluido', status: idGravado ? 'sucesso' : 'aviso', documentoId: doc.id, resultado: 'compartilhado', motivo: idGravado ? '' : 'id_permissao_nao_gravado' });
  return { sucesso: true, resultado: 'compartilhado', compartilhado_em: agora, file_url: doc.file_url };
}

// ===== Revogar =====
export async function revogar(ctx, doc) {
  const { sdk, user, empresaId } = ctx;
  if (!podeRevogar(user, empresaId, doc)) return negar(ctx, doc, 'revogar');
  if (!emRisco(doc)) return { sucesso: true, resultado: 'ja_privado' };

  await ctx.log({ acao: 'revogar_solicitado', status: 'aviso', documentoId: doc.id, resultado: 'solicitado' });
  const agora = () => new Date().toISOString();

  if (!doc.drive_file_id) {
    await gravarEstado(sdk, doc.id, { estado_compartilhamento: 'erro_revogacao', drive_status_motivo: 'sem_identificador_drive', drive_verificado_em: agora() });
    await ctx.log({ acao: 'revogar_falha', status: 'erro', documentoId: doc.id, resultado: 'nao_confirmado', motivo: 'sem_identificador_drive' });
    return { sucesso: false, resultado: 'nao_confirmado', motivo: 'sem_identificador_drive', mensagem: MENSAGENS.sem_identificador_drive };
  }

  const token = await ctx.token();
  if (!token) {
    await gravarEstado(sdk, doc.id, { estado_compartilhamento: 'erro_revogacao', drive_status_motivo: 'sem_conexao', drive_verificado_em: agora() });
    await semConexao(ctx, doc, 'revogar');
    return { sucesso: false, resultado: 'nao_confirmado', motivo: 'sem_conexao', mensagem: MENSAGENS.sem_conexao };
  }

  // compartilhado_em é mantido até a confirmação.
  await gravarEstado(sdk, doc.id, { estado_compartilhamento: 'revogacao_pendente', drive_verificado_em: agora() });

  const r = await revogarPublico(ctx.fetchFn, token, {
    fileId: doc.drive_file_id, permissionId: doc.drive_permission_id, contaAtual: await ctx.conta(), contaArquivo: doc.drive_conta_email,
  });

  if (r.resultado !== 'revogado') {
    await gravarEstado(sdk, doc.id, { estado_compartilhamento: 'erro_revogacao', drive_status_motivo: r.motivo, drive_verificado_em: agora() });
    await ctx.log({ acao: 'revogar_falha', status: 'erro', documentoId: doc.id, resultado: r.resultado, motivo: r.motivo });
    return { sucesso: false, resultado: r.resultado, motivo: r.motivo, mensagem: mensagemMotivo(r.motivo, doc) };
  }

  const t = agora();
  const gravado = await gravarEstado(sdk, doc.id, {
    estado_compartilhamento: 'privado', compartilhado_em: null, drive_permission_id: null, revogado_em: t, drive_status_motivo: '', drive_verificado_em: t,
  });
  if (!gravado) {
    await ctx.log({ acao: 'revogar_falha', status: 'erro', documentoId: doc.id, resultado: 'nao_confirmado', motivo: 'falha_persistencia' });
    return { sucesso: false, resultado: 'nao_confirmado', motivo: 'falha_persistencia', mensagem: 'O link foi removido no Google Drive, mas o sistema não conseguiu atualizar o registro. Tente novamente.' };
  }
  await ctx.log({ acao: 'revogar_concluido', status: 'sucesso', documentoId: doc.id, resultado: 'revogado', motivo: r.ja_privado ? 'ja_estava_privado' : '' });
  return { sucesso: true, resultado: 'revogado' };
}

// ===== Vincular arquivo enviado ao documento recém-criado =====
export async function vincular(ctx, doc, fileId) {
  const { sdk, user, empresaId } = ctx;
  if (!fileId) return { http: 400, sucesso: false, error: 'Arquivo não informado.' };
  if (!mesmaEmpresa(user, empresaId, doc) || !(user.role === 'super_admin' || ehAdministradorDaEmpresa(user) || doc.created_by_id === user.id)) return negar(ctx, doc, 'vincular');
  if (doc.drive_file_id) return { http: 409, sucesso: false, error: 'Este documento já possui um arquivo vinculado.' };

  const token = await ctx.token();
  if (!token) { await semConexao(ctx, doc, 'vincular'); return { sucesso: false, resultado: 'sem_conexao', mensagem: MENSAGENS.sem_conexao }; }

  const arq = await obterArquivo(ctx.fetchFn, token, fileId);
  if (!arq.ok) {
    await ctx.log({ acao: 'vincular_falha', status: 'erro', documentoId: doc.id, resultado: 'falhou', motivo: classificarFalha(arq.status, await ctx.conta(), '') });
    return { sucesso: false, resultado: 'falhou', mensagem: 'Não foi possível confirmar o arquivo no Google Drive.' };
  }
  // O arquivo precisa ter sido enviado por esta empresa através do sistema.
  if (arq.corpo?.appProperties?.webrex_empresa !== doc.empresa_id) return negar(ctx, doc, 'vincular_arquivo_de_outra_empresa');

  const pub = await listarPermissoesPublicas(ctx.fetchFn, token, fileId);
  const estado = !pub.ok ? 'revogacao_pendente' : pub.ids.length ? 'compartilhado' : 'privado';
  const dados = {
    drive_file_id: fileId, drive_conta_email: await ctx.conta(), estado_compartilhamento: estado,
    drive_permission_id: pub.ids[0] || null, drive_verificado_em: new Date().toISOString(),
    drive_status_motivo: pub.ok ? '' : 'estado_nao_confirmado',
    ...(estado === 'compartilhado' ? { compartilhado_em: new Date().toISOString() } : {}),
  };
  const ok = await gravarEstado(sdk, doc.id, dados, ['estado_compartilhamento', 'drive_file_id']);
  await ctx.log({ acao: 'vincular_arquivo', status: ok ? 'sucesso' : 'erro', documentoId: doc.id, resultado: ok ? estado : 'falhou', motivo: ok ? '' : 'falha_persistencia' });
  return ok ? { sucesso: true, estado } : { sucesso: false, resultado: 'falhou', mensagem: MENSAGENS.falha_persistencia };
}

// ===== Consulta completa com paginação =====
export async function listarTodos(entity, query, max = 5000) {
  const out = [];
  let cursor = null;
  do {
    const page = await entity.filter(query, { sort: '-created_date', limit: 200, ...(cursor ? { cursor } : {}) });
    out.push(...(page.items || []));
    cursor = page.has_more ? page.next_cursor : null;
  } while (cursor && out.length < max);
  return out;
}

export async function listarLinks(ctx) {
  const E = ctx.sdk.entities.Documento;
  const ativos = await listarTodos(E, { empresa_id: ctx.empresaId, estado_compartilhamento: { $in: ESTADOS_RISCO } });
  const legado = await listarTodos(E, { empresa_id: ctx.empresaId, drive_file_id: { $exists: true }, estado_compartilhamento: { $exists: false } });
  const mapa = new Map();
  for (const d of [...ativos, ...legado]) if (emRisco(d) && d.empresa_id === ctx.empresaId) mapa.set(d.id, d);
  return [...mapa.values()].map((d) => ({
    id: d.id, nome: d.nome, nome_cliente: d.nome_cliente || '', compartilhado_em: d.compartilhado_em || null,
    estado: d.estado_compartilhamento || 'compartilhado', motivo: d.drive_status_motivo || '', conta: d.drive_conta_email || '',
  }));
}

// ===== Exclusão segura =====
// Documento com link ativo só é excluído depois da revogação confirmada; senão o registro é preservado.
export async function excluir(ctx, docs) {
  const { sdk, user, empresaId } = ctx;
  await ctx.log({ acao: 'exclusao_solicitada', status: 'aviso', resultado: 'solicitado', motivo: `quantidade=${docs.length}` });
  const privados = [];
  const bloqueados = [];
  let negados = 0;
  let excluidos = 0;

  for (const doc of docs) {
    if (!podeExcluir(user, empresaId, doc)) { negados++; await negar(ctx, doc, 'excluir'); continue; }
    if (!emRisco(doc)) { privados.push(doc.id); continue; }
    const r = await revogar(ctx, doc);
    if (!r.sucesso) {
      bloqueados.push({ id: doc.id, nome: doc.nome, mensagem: r.mensagem || r.error });
      await ctx.log({ acao: 'exclusao_bloqueada', status: 'erro', documentoId: doc.id, resultado: 'bloqueado', motivo: r.motivo || r.resultado });
      continue;
    }
    await sdk.entities.Documento.delete(doc.id);
    excluidos++;
  }

  for (let i = 0; i < privados.length; i += 100) {
    const lote = privados.slice(i, i + 100);
    // A condição de estado evita apagar algo que tenha sido compartilhado entre a leitura e a exclusão.
    await sdk.entities.Documento.deleteMany({ id: { $in: lote }, estado_compartilhamento: { $nin: ESTADOS_RISCO } });
    // Conta o que realmente saiu, em vez de confiar no retorno.
    const restantes = await sdk.entities.Documento.filter({ id: { $in: lote } });
    excluidos += lote.length - restantes.length;
    for (const d of restantes) bloqueados.push({ id: d.id, nome: d.nome, mensagem: 'O documento não pôde ser excluído. Tente novamente.' });
  }

  await ctx.log({
    acao: bloqueados.length || negados ? 'exclusao_parcial' : 'exclusao_concluida',
    status: bloqueados.length || negados ? 'aviso' : 'sucesso',
    resultado: `excluidos=${excluidos}`, motivo: `bloqueados=${bloqueados.length}; negados=${negados}`,
  });
  return { sucesso: bloqueados.length === 0 && negados === 0, excluidos, bloqueados, negados };
}