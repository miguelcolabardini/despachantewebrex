import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import { erroInterno, ehDonoEmpresa, empresaDoUsuario } from '../../shared/seguranca.ts';
import { criarSessaoPortal } from '../../shared/stripeAssinatura.ts';
import { modoStripe, modoDoRegistro } from '../../shared/stripeModo.ts';

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    // Sem sessão o SDK lança erro: tratamos como não autenticado, não como falha interna.
    let user: any = null;
    try {
      user = await base44.auth.me();
    } catch {
      user = null;
    }
    if (!user) return Response.json({ error: 'Não autenticado' }, { status: 401 });
    if (!ehDonoEmpresa(user)) {
      return Response.json({ error: 'Apenas o administrador da empresa pode gerenciar a assinatura.' }, { status: 403 });
    }

    const origin = req.headers.get('X-Base44-App-Url');
    if (!origin) {
      console.error('stripePortal: cabeçalho X-Base44-App-Url ausente');
      return Response.json({ error: 'Não foi possível abrir o portal de cobrança.' }, { status: 500 });
    }

    const empresaId = empresaDoUsuario(user);
    const registros = await base44.asServiceRole.entities.PlanoEmpresa.filter({ empresa_id: empresaId });
    const registro = registros?.[0];
    // Só abre o portal do modo atual: customer de teste não abre portal real.
    if (!registro?.stripe_customer_id || modoDoRegistro(registro) !== modoStripe()) {
      return Response.json({ error: 'Nenhuma assinatura encontrada para esta empresa.' }, { status: 404 });
    }

    const url = await criarSessaoPortal(registro.stripe_customer_id, `${origin}/app/minha-conta`);
    return Response.json({ url });
  } catch (error) {
    console.error('stripePortal', error);
    return erroInterno('stripePortal', error);
  }
}