import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import { erroInterno, empresaDoUsuario, ehDonoEmpresa } from '../../shared/seguranca.ts';
import { configStripe, modoDoRegistro } from '../../shared/stripeModo.ts';

const CONFIRMACAO = 'EXCLUIR';

// Entidades operacionais apagadas na exclusão da conta (dados pessoais dos clientes do despachante).
const ENTIDADES_APAGADAS = [
  'Cliente',
  'Veiculo',
  'Processo',
  'Documento',
  'Orcamento',
  'Agendamento',
  'Lead',
  'ModeloMensagem',
  'CampanhaSazonal',
  'ConfiguracaoWhatsApp',
  'ConfiguracaoEmpresa',
];

async function cancelarAssinatura(registro) {
  if (!registro?.stripe_subscription_id) return 'sem assinatura';
  const modo = modoDoRegistro(registro);
  const chave = configStripe(modo).chaveSecreta;
  if (!chave) return 'chave ausente';
  const res = await fetch(
    `https://api.stripe.com/v1/subscriptions/${registro.stripe_subscription_id}`,
    {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${chave}`, 'Stripe-Version': '2025-10-29.clover' },
    }
  );
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json?.error?.message || 'falha ao cancelar assinatura');
  return json.status || 'cancelada';
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Não autenticado.' }, { status: 401 });

    // Somente o dono da empresa (funcionário nunca vê nem executa).
    if (!ehDonoEmpresa(user) || user.role === 'super_admin') {
      return Response.json(
        { error: 'Apenas o dono da empresa pode excluir a conta.' },
        { status: 403 }
      );
    }

    const body = await req.json().catch(() => ({}));
    if (String(body?.confirmacao || '').trim().toUpperCase() !== CONFIRMACAO) {
      return Response.json(
        { error: `Digite ${CONFIRMACAO} para confirmar a exclusão.` },
        { status: 400 }
      );
    }

    const empresaId = empresaDoUsuario(user);
    if (!empresaId) return Response.json({ error: 'Empresa não identificada.' }, { status: 400 });

    const sdk = base44.asServiceRole;
    const registros = await sdk.entities.PlanoEmpresa.filter({ empresa_id: empresaId });
    const registro = registros?.[0];

    let assinatura = 'não iniciada';
    try {
      assinatura = await cancelarAssinatura(registro);
    } catch (e) {
      console.error('[excluirContaEmpresa] cancelamento no Stripe', e?.message || e);
      return Response.json(
        { error: 'Não foi possível cancelar a assinatura. Tente novamente em instantes.' },
        { status: 502 }
      );
    }

    const apagados: Record<string, any> = {};
    const filtro = { empresa_id: empresaId };
    const alvos: Array<[string, () => Promise<any>]> = [
      ['Cliente', () => sdk.entities.Cliente.deleteMany(filtro)],
      ['Veiculo', () => sdk.entities.Veiculo.deleteMany(filtro)],
      ['Processo', () => sdk.entities.Processo.deleteMany(filtro)],
      ['Documento', () => sdk.entities.Documento.deleteMany(filtro)],
      ['Orcamento', () => sdk.entities.Orcamento.deleteMany(filtro)],
      ['Agendamento', () => sdk.entities.Agendamento.deleteMany(filtro)],
      ['Lead', () => sdk.entities.Lead.deleteMany(filtro)],
      ['ModeloMensagem', () => sdk.entities.ModeloMensagem.deleteMany(filtro)],
      ['CampanhaSazonal', () => sdk.entities.CampanhaSazonal.deleteMany(filtro)],
      ['ConfiguracaoWhatsApp', () => sdk.entities.ConfiguracaoWhatsApp.deleteMany(filtro)],
      ['ConfiguracaoEmpresa', () => sdk.entities.ConfiguracaoEmpresa.deleteMany(filtro)],
    ];
    for (const [nome, executar] of alvos) {
      try {
        const resultado = await executar();
        apagados[nome] = resultado?.deleted ?? 0;
      } catch (e) {
        console.error(`[excluirContaEmpresa] ${nome}`, e?.message || e);
        apagados[nome] = 'erro';
      }
    }

    if (registro) {
      await sdk.entities.PlanoEmpresa.update(registro.id, {
        ativo: false,
        acesso_bloqueado: true,
        status_assinatura: 'canceled',
        trial_ativo: false,
        stripe_subscription_id: '',
      });
    }

    try {
      await sdk.entities.LogAuditoria.create({
        categoria: 'lgpd',
        acao: 'conta_excluida',
        descricao: `Dono da empresa solicitou exclusão da conta. Assinatura: ${assinatura}. Registros apagados: ${JSON.stringify(apagados)}`,
        ator_id: user.id,
        ator_email: user.email,
        empresa_id: empresaId,
        empresa_nome: user.full_name || '',
        data_hora: new Date().toISOString(),
      });
    } catch (e) {
      console.error('[excluirContaEmpresa] auditoria', e?.message || e);
    }

    return Response.json({
      success: true,
      assinatura,
      apagados,
      mantidos: ['Cobranca (obrigação fiscal, 5 anos)', 'LogAuditoria (6 meses)', 'PlanoEmpresa (bloqueado)'],
    });
  } catch (error) {
    return erroInterno('excluirContaEmpresa', error);
  }
}