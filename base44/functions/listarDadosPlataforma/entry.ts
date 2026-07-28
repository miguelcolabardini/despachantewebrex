import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    // Apenas o dono da plataforma pode acessar estes dados
    const ownerEmail = Deno.env.get("OWNER_EMAIL");
    const PLATFORM_OWNER_EMAIL = 'webexprextechnology@gmail.com';
    const isOwner = user.role === 'super_admin' ||
      (ownerEmail && user.email === ownerEmail) ||
      user.email === PLATFORM_OWNER_EMAIL;
    if (!isOwner) return Response.json({ error: 'Forbidden' }, { status: 403 });

    // Buscar todos os dados via service role (bypassa RLS)
    const [planos, usuarios, usoIA, processos, logsIntegracao, convitesEquipe, cobrancas, documentos, assinaturas, clientes, veiculos] = await Promise.all([
      base44.asServiceRole.entities.PlanoEmpresa.list('-created_date', 500),
      base44.asServiceRole.entities.User.list(),
      base44.asServiceRole.entities.UsoIA.list('-created_date', 500),
      base44.asServiceRole.entities.Processo.list('-created_date', 500),
      base44.asServiceRole.entities.LogIntegracao.list('-created_date', 200),
      base44.asServiceRole.entities.ConviteEquipe.list('-created_date', 200),
      base44.asServiceRole.entities.Cobranca.list('-created_date', 500),
      base44.asServiceRole.entities.Documento.list('-created_date', 500),
      base44.asServiceRole.entities.AssinaturaDocumento.list('-created_date', 200),
      base44.asServiceRole.entities.Cliente.list('-created_date', 500),
      base44.asServiceRole.entities.Veiculo.list('-created_date', 500),
    ]);

    return Response.json({
      planos,
      usuarios,
      usoIA,
      processos,
      logsIntegracao,
      convitesEquipe,
      cobrancas,
      documentos,
      assinaturas,
      clientes,
      veiculos,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}