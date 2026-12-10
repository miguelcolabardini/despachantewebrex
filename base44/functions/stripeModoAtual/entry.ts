import { exigirSuperAdmin } from '../../shared/plataformaAuth.ts';
import { modoStripe } from '../../shared/stripeModo.ts';

// Informa apenas o modo do Stripe ("live" ou "test") para o painel da plataforma.
// Restrito ao dono da plataforma. Nenhum segredo é exposto.
export default async function (req) {
  try {
    const { erro } = await exigirSuperAdmin(req);
    if (erro) return erro;
    return Response.json({ modo: modoStripe() });
  } catch (error) {
    console.error('stripeModoAtual', error);
    return Response.json({ error: 'Não foi possível verificar o modo do Stripe.' }, { status: 500 });
  }
}