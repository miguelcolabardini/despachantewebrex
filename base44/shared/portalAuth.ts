// Autenticação do cliente no portal público (código de acesso + CPF).
// - Mensagem única para código inexistente e CPF errado.
// - 5 falhas em 15 minutos bloqueiam o código por 30 minutos.
// - Código expirado é rejeitado (validade em portal_token_expira_em).
import { verificarBloqueio, registrarTentativa, zerarTentativas } from './limiteTentativas.ts';
import { ipDaRequisicao } from './seguranca.ts';

export const MSG_ACESSO_INVALIDO = 'Código ou CPF inválido.';
const MAX_FALHAS = 5;
const JANELA_MS = 15 * 60 * 1000;
const BLOQUEIO_MS = 30 * 60 * 1000;
export const VALIDADE_CODIGO_DIAS = 90;

export async function resolverClientePortal(sdk, portalToken, cpf) {
  const token = String(portalToken || '').trim();
  const cpfLimpo = String(cpf || '').replace(/\D/g, '');
  if (!token || !cpfLimpo) {
    return { error: 'Informe o código de acesso e o CPF.', status: 400 };
  }
  if (token.length > 100) {
    return { error: MSG_ACESSO_INVALIDO, status: 403 };
  }

  const ctx = await verificarBloqueio(sdk, 'portal', token);
  if (ctx.bloqueado) {
    return { error: 'Muitas tentativas incorretas. Aguarde 30 minutos e tente novamente.', status: 429 };
  }

  let cliente = null;
  let expiraEm = null;
  const clientes = await sdk.entities.Cliente.filter({ portal_token: token });
  if (clientes && clientes.length > 0) {
    cliente = clientes[0];
    expiraEm = cliente.portal_token_expira_em;
  } else {
    const processos = await sdk.entities.Processo.filter({ portal_token: token });
    if (processos && processos.length > 0 && processos[0].cliente_id) {
      const encontrados = await sdk.entities.Cliente.filter({ id: processos[0].cliente_id });
      cliente = (encontrados && encontrados[0]) || null;
      expiraEm = processos[0].portal_token_expira_em;
    }
  }

  const cpfCliente = cliente ? String(cliente.cpf_cnpj || '').replace(/\D/g, '') : '';
  if (!cliente || !cpfCliente || cpfCliente !== cpfLimpo) {
    await registrarTentativa(sdk, ctx, MAX_FALHAS, JANELA_MS, BLOQUEIO_MS);
    return { error: MSG_ACESSO_INVALIDO, status: 403 };
  }

  if (!expiraEm || new Date(expiraEm).getTime() < Date.now()) {
    return { error: 'Este código de acesso expirou. Solicite um novo link ao seu despachante.', status: 403 };
  }

  await zerarTentativas(sdk, ctx);
  return { cliente, token };
}

// Processo pertencente ao cliente autenticado (ou null).
export async function processoDoCliente(sdk, cliente, processoId) {
  if (!processoId) return null;
  const procs = await sdk.entities.Processo.filter({ id: String(processoId), cliente_id: cliente.id })
    .catch((e) => (e.status === 400 ? [] : Promise.reject(e)));
  return (procs && procs[0]) || null;
}

// Registro de acesso no portal (não interrompe o fluxo se falhar).
export async function registrarAcessoPortal(sdk, req, { cliente, processoId, token, acao }) {
  try {
    await sdk.entities.PortalAcesso.create({
      empresa_id: cliente.empresa_id || cliente.created_by_id || '',
      cliente_id: cliente.id,
      processo_id: processoId || '',
      portal_token: token,
      ip: ipDaRequisicao(req),
      navegador: req.headers.get('user-agent') || 'desconhecido',
      acao,
      data_acesso: new Date().toISOString(),
    });
  } catch (e) {
    console.error('[registrarAcessoPortal]', e);
  }
}