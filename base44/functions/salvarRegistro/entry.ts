// Único caminho de escrita de Processo, Cobranca, Documento, Veiculo e
// AssinaturaDocumento pelo app. RLS fecha create/update nessas entidades;
// esta função usa service role somente depois de validar identidade, empresa
// e todos os vínculos (ver base44/shared/vinculos.ts).
import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { erroInterno, empresaDoUsuario, ehAdministradorDaEmpresa, ehDonoEmpresa, resolverDonos } from '../../shared/seguranca.ts';
import {
  ENTIDADES_SUPORTADAS,
  OPERACOES_POR_ENTIDADE,
  filtrarCampos,
  validarRegistro,
  idsParaCarregar,
  carregarMapas,
  somarRefs,
  ehIdValido,
  hashDoPayload,
  agruparExistentesPorIndice,
  ehAprovacaoDeDocumento,
  camposDeAuditoria,
  camposDeValidacao,
} from '../../shared/vinculos.ts';

const MAX_LOTE = 500;
const MSG_SEM_PERMISSAO_APROVAR = 'Seu perfil não tem permissão para aprovar documentos.';
// Lote é recusado por inteiro: a mensagem precisa deixar claro que nada foi gravado.
const MSG_SEM_PERMISSAO_APROVAR_LOTE = `${MSG_SEM_PERMISSAO_APROVAR} Nada foi gravado.`;

function respostaErro(mensagem, status) {
  return Response.json({ error: mensagem }, { status });
}

// Registros já gravados com este lote: o próprio banco é o progresso da operação.
async function carregarDoLote(sdk, entidade, loteId, empresaId) {
  const todos = [];
  let cursor = null;
  for (let pagina = 0; pagina < 6; pagina++) {
    const opcoes = { limit: 100 };
    if (cursor) opcoes.cursor = cursor;
    const res = await sdk.entities[entidade].filter({ lote_id: loteId, empresa_id: empresaId }, opcoes);
    const itens = Array.isArray(res) ? res : (res?.items || []);
    todos.push(...itens);
    if (Array.isArray(res) || !res?.has_more || !res?.next_cursor) break;
    cursor = res.next_cursor;
  }
  return todos;
}

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return respostaErro('Não autorizado.', 401);
    const sdk = base44.asServiceRole;

    const body = await req.json().catch(() => ({}));
    const { entidade, operacao, id, dados, registros, lote_id, empresa_id: empresaInformada } = body || {};

    // Allowlist fixa: a função não é um proxy de escrita.
    if (!ENTIDADES_SUPORTADAS.includes(entidade)) {
      return respostaErro('Entidade não permitida.', 400);
    }
    // "lote" é aceito para qualquer entidade suportada; cada registro do lote
    // é conferido individualmente contra as operações permitidas.
    if (operacao !== 'lote' && !(OPERACOES_POR_ENTIDADE[entidade] || []).includes(operacao)) {
      return respostaErro('Operação não permitida.', 400);
    }

    // Empresa resolvida no servidor. Super_admin indica a empresa de destino
    // explicitamente (criações) ou herda a do próprio registro (atualizações),
    // sempre passando pelas mesmas validações de integridade.
    const propria = empresaDoUsuario(user);
    let empresaId = propria;
    if (user.role === 'super_admin') {
      // Numa atualização, a empresa de destino é a do próprio registro: as telas
      // não têm seletor de empresa e o super_admin precisa poder editar o que vê.
      let destino = empresaInformada;
      if (!ehIdValido(destino) && operacao === 'update' && ehIdValido(id)) {
        const [alvo] = await sdk.entities[entidade].filter({ id });
        if (alvo && ehIdValido(alvo.empresa_id)) destino = alvo.empresa_id;
      }
      // Criação: a empresa é a do registro referenciado, nunca a do payload.
      if (!ehIdValido(destino) && operacao === 'create' && dados) {
        for (const [refEntidade, refId] of [['Processo', dados.processo_id], ['Cliente', dados.cliente_id]]) {
          if (!ehIdValido(refId)) continue;
          const [ref] = await sdk.entities[refEntidade].filter({ id: refId });
          if (ref && ehIdValido(ref.empresa_id)) { destino = ref.empresa_id; break; }
        }
      }
      if (!ehIdValido(destino)) {
        return respostaErro('Informe a empresa de destino.', 400);
      }
      const [empresa] = await sdk.entities.User.filter({ id: destino });
      if (!empresa) return respostaErro('Empresa não encontrada.', 404);
      // Destino tem de ser uma empresa (dono), não um funcionário qualquer.
      if (!ehDonoEmpresa(empresa)) {
        const donos = await resolverDonos(sdk, [destino]);
        const dono = donos.get(destino);
        return respostaErro(
          dono && dono.id !== destino
            ? `O usuário informado não é uma empresa. Use o id do proprietário (${dono.id}).`
            : 'O usuário informado não é uma empresa.',
          403,
        );
      }
      empresaId = destino;
    } else if (empresaInformada && empresaInformada !== propria) {
      return respostaErro('Sem permissão para indicar outra empresa.', 403);
    }
    if (!empresaId) return respostaErro('Empresa não identificada.', 400);

    // Data/hora do servidor: auditoria de tudo que for gravado nesta chamada.
    const agora = new Date().toISOString();

    // empresa_id vindo do payload nunca é aceito para trocar de empresa.
    const conferirEmpresaDoPayload = (dadosDoRegistro) => {
      const informada = dadosDoRegistro?.empresa_id;
      if (informada && informada !== empresaId) {
        return 'Sem permissão para gravar em outra empresa.';
      }
      return null;
    };

    // ---------------------------------------------------------------- create
    if (operacao === 'create') {
      const conflito = conferirEmpresaDoPayload(dados);
      if (conflito) return respostaErro(conflito, 403);

      const filtro = filtrarCampos(entidade, dados);
      if (filtro.erro) return respostaErro(filtro.erro, filtro.status);

      const limpos = filtro.dados;
      // Aprovar ou rejeitar documento é ato administrativo da empresa.
      if (ehAprovacaoDeDocumento(entidade, limpos) && !ehAdministradorDaEmpresa(user)) {
        return respostaErro(MSG_SEM_PERMISSAO_APROVAR, 403);
      }

      const mapas = await carregarMapas(sdk, idsParaCarregar(entidade, limpos, null));
      const validacao = validarRegistro({ entidade, dados: limpos, existente: null, empresaId, mapas });
      if (validacao.erro) return respostaErro(validacao.erro, validacao.status);

      const dadosCriacao = {
        ...limpos,
        empresa_id: empresaId,
        ...camposDeAuditoria(entidade, user, agora),
        ...camposDeValidacao(entidade, limpos, user, agora),
      };
      // A solicitação nasce sempre pendente; a conclusão é do portal.
      if (entidade === 'AssinaturaDocumento') dadosCriacao.status = 'pendente';

      const registro = await sdk.entities[entidade].create(dadosCriacao);
      return Response.json({ success: true, registro });
    }

    // ---------------------------------------------------------------- update
    if (operacao === 'update') {
      if (!ehIdValido(id)) return respostaErro('ID do registro inválido.', 400);
      const conflito = conferirEmpresaDoPayload(dados);
      if (conflito) return respostaErro(conflito, 403);

      const [existente] = await sdk.entities[entidade].filter({ id });
      if (!existente) return respostaErro('Registro não encontrado.', 404);
      if ((existente.empresa_id || '') !== empresaId) {
        return respostaErro('Registro não encontrado.', 404);
      }

      const filtro = filtrarCampos(entidade, dados);
      if (filtro.erro) return respostaErro(filtro.erro, filtro.status);

      const limpos = filtro.dados;
      // Aprovar ou rejeitar documento é ato administrativo da empresa.
      if (ehAprovacaoDeDocumento(entidade, limpos) && !ehAdministradorDaEmpresa(user)) {
        return respostaErro(MSG_SEM_PERMISSAO_APROVAR, 403);
      }

      const mapas = await carregarMapas(sdk, idsParaCarregar(entidade, limpos, existente));
      const validacao = validarRegistro({ entidade, dados: limpos, existente, empresaId, mapas });
      if (validacao.erro) return respostaErro(validacao.erro, validacao.status);

      const registro = await sdk.entities[entidade].update(id, {
        ...limpos,
        ...camposDeAuditoria(entidade, user, agora),
        ...camposDeValidacao(entidade, limpos, user, agora),
      });
      return Response.json({ success: true, registro });
    }

    // ------------------------------------------------------------------ lote
    if (!Array.isArray(registros) || registros.length === 0) {
      return respostaErro('Nenhum registro informado.', 400);
    }
    if (registros.length > MAX_LOTE) {
      return respostaErro(`O limite é de ${MAX_LOTE} registros por lote.`, 400);
    }

    // 1) Normaliza, filtra e confere os índices de cada registro.
    const itens = [];
    for (let i = 0; i < registros.length; i++) {
      const bruto = registros[i] || {};
      const dadosItem = bruto.dados ? bruto.dados : (() => {
        const { id: _ignorado, ...resto } = bruto;
        return resto;
      })();
      const idItem = bruto.id || null;
      const indice = Number.isInteger(bruto.indice) && bruto.indice >= 0 ? bruto.indice : i;

      if (idItem && !(OPERACOES_POR_ENTIDADE[entidade] || []).includes('update')) {
        return respostaErro(`Atualização não permitida para ${entidade}.`, 400);
      }
      const conflito = conferirEmpresaDoPayload(dadosItem);
      if (conflito) return respostaErro(`${conflito} (registro ${i + 1})`, 403);

      const filtro = filtrarCampos(entidade, dadosItem);
      if (filtro.erro) return respostaErro(`${filtro.erro} (registro ${i + 1})`, filtro.status);

      // Aprovação/rejeição (inclusive em item de update de lote) é conferida aqui,
      // na etapa 1, antes de qualquer escrita da etapa 6: um único item sem
      // permissão recusa o lote inteiro e nada é gravado.
      if (ehAprovacaoDeDocumento(entidade, filtro.dados) && !ehAdministradorDaEmpresa(user)) {
        return respostaErro(MSG_SEM_PERMISSAO_APROVAR_LOTE, 403);
      }

      itens.push({ indice, id: idItem, dados: filtro.dados, hash: null });
    }

    const indicesVistos = new Set();
    for (const it of itens) {
      if (indicesVistos.has(it.indice)) {
        return respostaErro(`O índice ${it.indice} aparece mais de uma vez no lote.`, 400);
      }
      indicesVistos.add(it.indice);
    }

    const criaAlgo = itens.some((it) => !it.id);
    if (criaAlgo && !ehIdValido(lote_id)) {
      return respostaErro('Informe um lote_id válido (24 caracteres hexadecimais) para lotes com criação.', 400);
    }

    // 2) Registros já gravados por esta operação. Duplicidade interrompe tudo.
    const doLote = new Map();
    if (criaAlgo) {
      const achados = await carregarDoLote(sdk, entidade, lote_id, empresaId);
      const { porIndice, duplicados } = agruparExistentesPorIndice(achados);
      if (duplicados.length > 0) {
        return Response.json({
          error: 'Duplicidade de operação detectada no lote. Nada foi gravado.',
          lote_id,
          duplicados,
        }, { status: 409 });
      }
      porIndice.forEach((lista, indice) => doLote.set(indice, lista[0]));
    }

    // 3) Hash do conteúdo de cada criação: retry fiel pula, conteúdo diferente conflita.
    for (const it of itens) {
      if (it.id) continue;
      it.hash = await hashDoPayload(entidade, it.dados);
      const existente = doLote.get(it.indice);
      if (!existente) continue;
      if (existente.lote_hash && existente.lote_hash === it.hash) continue;
      return Response.json({
        error: 'O conteúdo deste índice difere da operação original. Nada foi gravado.',
        lote_id,
        lote_indice: it.indice,
        registro_id: existente.id,
      }, { status: 409 });
    }

    const pulados = new Set();
    for (const it of itens) {
      if (it.id) continue;
      const existente = doLote.get(it.indice);
      if (existente && existente.lote_hash === it.hash) pulados.add(it.indice);
    }

    // 4) Registros existentes (updates): todos precisam existir e ser da empresa.
    const idsAtualizar = itens.filter((it) => it.id).map((it) => it.id);
    const existentes = new Map();
    for (let i = 0; i < idsAtualizar.length; i += 100) {
      const grupo = idsAtualizar.slice(i, i + 100);
      const achados = await sdk.entities[entidade].filter({ id: { $in: grupo } });
      (achados || []).forEach((r) => existentes.set(r.id, r));
    }
    const problemas = [];
    itens.forEach((it) => {
      if (!it.id) return;
      if (!ehIdValido(it.id)) { problemas.push({ indice: it.indice, erro: 'ID do registro inválido.' }); return; }
      const existente = existentes.get(it.id);
      if (!existente || (existente.empresa_id || '') !== empresaId) {
        problemas.push({ indice: it.indice, erro: 'Registro não encontrado.' });
      }
    });
    if (problemas.length > 0) {
      return Response.json({
        error: 'Há registros inválidos no lote. Nada foi gravado.',
        invalidos: problemas,
      }, { status: 400 });
    }

    // 5) Valida os vínculos de tudo que será gravado, antes de qualquer escrita.
    const processaveis = itens.filter((it) => !pulados.has(it.indice));
    const refs = somarRefs(processaveis.map((it) => idsParaCarregar(entidade, it.dados, existentes.get(it.id) || null)));
    const mapas = await carregarMapas(sdk, refs);
    processaveis.forEach((it) => {
      const validacao = validarRegistro({
        entidade,
        dados: it.dados,
        existente: existentes.get(it.id) || null,
        empresaId,
        mapas,
      });
      if (validacao.erro) problemas.push({ indice: it.indice, erro: validacao.erro });
    });
    if (problemas.length > 0) {
      return Response.json({
        error: 'Há registros com vínculos inválidos no lote. Nada foi gravado.',
        invalidos: problemas,
      }, { status: 400 });
    }

    // 6) Grava na ordem recebida. Sem transação atômica na plataforma: cada
    // criação guarda lote_id/lote_indice/lote_hash, então um reenvio do mesmo
    // lote retoma do primeiro índice ausente sem duplicar.
    const resultados = new Map();
    pulados.forEach((indice) => resultados.set(indice, doLote.get(indice)));
    const criados = [];
    let gravados = 0;
    for (const it of processaveis) {
      try {
        let registro;
        const extras = {
          ...camposDeAuditoria(entidade, user, agora),
          ...camposDeValidacao(entidade, it.dados, user, agora),
        };
        if (it.id) {
          registro = await sdk.entities[entidade].update(it.id, { ...it.dados, ...extras });
        } else {
          const dadosFinais = {
            ...it.dados,
            ...extras,
            empresa_id: empresaId,
            lote_id,
            lote_indice: it.indice,
            lote_hash: it.hash,
          };
          if (entidade === 'AssinaturaDocumento') dadosFinais.status = 'pendente';
          registro = await sdk.entities[entidade].create(dadosFinais);
          criados.push(registro.id);
        }
        resultados.set(it.indice, registro);
        gravados += 1;
      } catch (e) {
        console.error('[salvarRegistro] falha no lote', it.indice, e);
        return Response.json({
          error: `Falha ao gravar o registro ${it.indice + 1}. `
            + `${gravados} registro(s) já foram gravados nesta chamada. `
            + 'Reenvie o mesmo lote para retomar — os índices já gravados não serão duplicados.',
          lote_id,
          gravados,
          criados,
          falhou_no_indice: it.indice,
        }, { status: 502 });
      }
    }

    const lista = [...resultados.entries()].sort((a, b) => a[0] - b[0]).map(([, registro]) => registro);
    return Response.json({
      success: true,
      registros: lista,
      gravados,
      pulados: pulados.size,
      retomado: pulados.size > 0,
    });
  } catch (error) {
    return erroInterno('salvarRegistro', error);
  }
}