import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const body = await req.json().catch(() => ({}));
    const {
      nome_completo, nome_empresa, email, telefone,
      tipo_documento, documento, instagram_usuario, confirmou_seguir_instagram
    } = body;

    if (!nome_completo || !nome_empresa || !email || !telefone || !tipo_documento || !documento) {
      return Response.json({ error: 'Todos os campos obrigatórios devem ser preenchidos.' }, { status: 400 });
    }

    if (confirmou_seguir_instagram !== true) {
      return Response.json({ error: 'É necessário seguir o Instagram para participar do beta.' }, { status: 400 });
    }

    const documentoLimpo = String(documento).replace(/\D/g, '');
    if (!documentoLimpo) {
      return Response.json({ error: 'Documento inválido.' }, { status: 400 });
    }

    const sdk = base44.asServiceRole;

    // Duplicidade: já tem convite com este documento
    const convites = await sdk.entities.ConviteBeta.filter({ documento: documentoLimpo });
    if (convites && convites.length > 0) {
      return Response.json({ error: 'Este CPF/CNPJ já participou ou está participando do programa Beta.' }, { status: 400 });
    }

    // Duplicidade: inscrição pendente/aprovada com este documento
    const inscricoes = await sdk.entities.InscricaoBeta.filter({ documento: documentoLimpo });
    if (inscricoes && inscricoes.some(i => i.status && i.status !== 'rejeitado')) {
      return Response.json({ error: 'Este CPF/CNPJ já participou ou está participando do programa Beta.' }, { status: 400 });
    }

    const agora = new Date().toISOString();

    await sdk.entities.InscricaoBeta.create({
      nome_completo: String(nome_completo).trim(),
      nome_empresa: String(nome_empresa).trim(),
      email: String(email).trim(),
      telefone: String(telefone).trim(),
      tipo_documento,
      documento: documentoLimpo,
      instagram_usuario: instagram_usuario || '',
      confirmou_seguir_instagram: true,
      status: 'pendente',
      criado_em: agora
    });

    // Notificar a plataforma
    const ownerEmail = Deno.env.get('OWNER_EMAIL');
    if (ownerEmail) {
      try {
        await sdk.integrations.Core.SendEmail({
          to: ownerEmail,
          subject: `Nova inscrição Beta — ${nome_empresa}`,
          body: `Nova inscrição no programa Beta recebida!\n\nNome: ${nome_completo}\nEmpresa: ${nome_empresa}\nE-mail: ${email}\nTelefone: ${telefone}\nDocumento (${tipo_documento.toUpperCase()}): ${documentoLimpo}\n\nAcesse a Plataforma > Inscrições Beta para analisar e aprovar esta inscrição.`
        });
      } catch (_) { /* e-mail não crítico */ }
    }

    return Response.json({ success: true });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}