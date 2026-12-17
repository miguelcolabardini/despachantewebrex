// Único caminho de escrita de Processo, Cobranca, Documento, Veiculo e
// AssinaturaDocumento pelo app. RLS fecha create/update nessas entidades;
// esta função usa service role somente depois de validar identidade, empresa
// e todos os vínculos (ver base44/shared/vinculos.ts).
import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { erroInterno, empresaDoUsuario } from '../../shared/seguranca.ts';
import {
  ENTIDADES_SUPORTADAS,
  OPERACOES_POR_ENTIDADE,
  filtrarCampos,
  validarRegistro,
  idsParaCarregar,
  carregarMapas,
  somarRefs,
  ehIdValido,
} from '../../shared/vinculos.ts';

const MAX_LOTE = 500;

function respostaErro(mensagem, status) {
  return Response.json({ error: mensagem }, { status });
}

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return respostaErro('Não autorizado.', 401);
    const sdk = base44.asServiceRole;

    const body = await req.json().catch(() => ({}));
    const { entidade, operacao, id, dados, registros, empresa_id: empresaInformada } = body || {};

    // Allowlist fixa: a função não é um proxy de escrita.
    if (!ENTIDADES_SUPORTADAS.includes(entidade)) {
      return respostaErro('Entidade não permitida.', 400);
    }
    // "lote" é aceito para qualquer entidade suportada; cada registro do lote
    // é conferido individualmente contra as operações permitidas.
    if (operacao !== 'lote' && !(OPERACOES_POR_ENTIDADE[entidade] || []).includes(operacao)) {
      return respostaErro('Operação não permitida.', 400);
    }

    // Empresa resolvida no servidor. Super_admin precisa indicar a empresa de
    // destino explicitamente e passa pelas mesmas validações de integridade.
    const propria = empresaDoUsuario(user);
    let empresaId = propria;
    if (user.role === 'super_admin') {
      if (!ehIdValido(empresaInformada)) {
        return respostaErro('Informe a empresa de destino.', 400);
      }
      const [empresa] = await sdk.entities.User.filter({ id: empresaInformada });
      if (!empresa) return respostaErro('Empresa não encontrada.', 404);
      empresaId = empresaInformada;
    } else if (empresaInformada && empresaInformada !== propria) {
      return respostaErro('Sem permissão para indicar outra empresa.', 403);
    }
    if (!empresaId) return respostaErro('Empresa não identificada.', 400);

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
      const mapas = await carregarMapas(sdk, idsParaCarregar(entidade, limpos, null));
      const validacao = validarRegistro({ entidade, dados: limpos, existente: null, empresaId, mapas });
      if (validacao.erro) return respostaErro(validacao.erro, validacao.status);

      const registro = await sdk.entities[entidade].create({ ...limpos, empresa_id: empresaId });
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
      const mapas = await carregarMapas(sdk, idsParaCarregar(entidade, limpos, existente));
      const validacao = validarRegistro({ entidade, dados: limpos, existente, empresaId, mapas });
      if (validacao.erro) return respostaErro(validacao.erro, validacao.status);

      const registro = await sdk.entities[entidade].update(id, limpos);
      return Response.json({ success: true, registro });
    }

    // ------------------------------------------------------------------ lote
    if (!Array.isArray(registros) || registros.length === 0) {
      return respostaErro('Nenhum registro informado.', 400);
    }
    if (registros.length > MAX_LOTE) {
      return respostaErro(`O limite é de ${MAX_LOTE} registros por lote.`, 400);
    }

    // 1) Normaliza e filtra os campos de cada registro.
    const itens = [];
    for (let i = 0; i < registros.length; i++) {
      const bruto = registros[i] || {};
      const dadosItem = bruto.dados ? bruto.dados : (() => {
        const { id: _ignorado, ...resto } = bruto;
        return resto;
      })();
      const idItem = bruto.id || null;

      if (idItem && !(OPERACOES_POR_ENTIDADE[entidade] || []).includes('update')) {
        return respostaErro(`Atualização não permitida para ${entidade}.`, 400);
      }
      const conflito = conferirEmpresaDoPayload(dadosItem);
      if (conflito) return respostaErro(`${conflito} (registro ${i + 1})`, 403);

      const filtro = filtrarCampos(entidade, dadosItem);
      if (filtro.erro) return respostaErro(`${filtro.erro} (registro ${i + 1})`, filtro.status);

      itens.push({ indice: i, id: idItem, dados: filtro.dados });
    }

    // 2) Registros existentes (updates): todos precisam existir e ser da empresa.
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

    // 3) Valida todos os vínculos antes de iniciar qualquer gravação.
    const refs = somarRefs(itens.map((it) => idsParaCarregar(entidade, it.dados, existentes.get(it.id) || null)));
    const mapas = await carregarMapas(sdk, refs);
    itens.forEach((it) => {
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

    // 4) Grava na ordem recebida. Sem transação atômica na plataforma: se uma
    // gravação falhar, a resposta informa o que já foi gravado para que o
    // chamador não repita o lote inteiro.
    const resultados = [];
    const criados = [];
    for (const it of itens) {
      try {
        const registro = it.id
          ? await sdk.entities[entidade].update(it.id, it.dados)
          : await sdk.entities[entidade].create({ ...it.dados, empresa_id: empresaId });
        resultados.push(registro);
        if (!it.id) criados.push(registro.id);
      } catch (e) {
        console.error('[salvarRegistro] falha no lote', it.indice, e);
        return Response.json({
          error: `Falha ao gravar o registro ${it.indice + 1} de ${itens.length}. `
            + `${resultados.length} registro(s) já foram gravados — verifique antes de repetir.`,
          gravados: resultados.length,
          criados,
          falhou_no_indice: it.indice,
        }, { status: 502 });
      }
    }

    return Response.json({
      success: true,
      registros: resultados,
      gravados: resultados.length,
      criados: criados.length,
    });
  } catch (error) {
    return erroInterno('salvarRegistro', error);
  }
}