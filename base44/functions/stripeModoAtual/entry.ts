import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import { modoStripe } from '../../shared/stripeModo.ts';

// Informa apenas o modo do Stripe ("live" ou "test") para o painel da plataforma.
// Nenhum segredo é exposto.
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Não autenticado' }, { status: 401 });
    return Response.json({ modo: modoStripe() });
  } catch (error) {
    console.error('stripeModoAtual', error);
    return Response.json({ modo: 'live' });
  }
}