// Controle de tentativas e limites de envio (portal, inscrição, contato).
// A chave é guardada como hash SHA-256: nenhum código, IP ou e-mail fica salvo em texto puro.
import { sha256 } from './seguranca.ts';

async function obterRegistro(sdk, tipo, chave) {
  const hash = await sha256(`${tipo}:${chave}`);
  const regs = await sdk.entities.ControleTentativa.filter({ chave: hash });
  return { hash, registro: (regs && regs[0]) || null };
}

// Retorna o contexto e se a chave está bloqueada agora.
export async function verificarBloqueio(sdk, tipo, chave) {
  const ctx = await obterRegistro(sdk, tipo, chave);
  const ate = ctx.registro && ctx.registro.bloqueado_ate ? new Date(ctx.registro.bloqueado_ate).getTime() : 0;
  return { ...ctx, tipo, bloqueado: ate > Date.now() };
}

// Conta uma tentativa. Ao atingir `max` dentro de `janelaMs`, bloqueia por `bloqueioMs`.
export async function registrarTentativa(sdk, ctx, max, janelaMs, bloqueioMs) {
  const agora = Date.now();
  const r = ctx.registro;
  const inicio = r && r.janela_inicio ? new Date(r.janela_inicio).getTime() : 0;
  const dentroJanela = inicio && (agora - inicio) < janelaMs;
  let tentativas = dentroJanela ? (r.tentativas || 0) + 1 : 1;
  const dados = {
    tipo: ctx.tipo,
    chave: ctx.hash,
    tentativas,
    janela_inicio: dentroJanela ? r.janela_inicio : new Date(agora).toISOString(),
  };
  if (tentativas >= max) {
    dados.bloqueado_ate = new Date(agora + bloqueioMs).toISOString();
    dados.tentativas = 0;
    dados.janela_inicio = new Date(agora).toISOString();
  }
  if (r) await sdk.entities.ControleTentativa.update(r.id, dados);
  else await sdk.entities.ControleTentativa.create(dados);
  return tentativas >= max;
}

export async function zerarTentativas(sdk, ctx) {
  if (ctx.registro && (ctx.registro.tentativas || ctx.registro.bloqueado_ate)) {
    await sdk.entities.ControleTentativa.update(ctx.registro.id, { tentativas: 0, bloqueado_ate: null });
  }
}