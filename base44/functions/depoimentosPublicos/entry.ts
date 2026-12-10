import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';
import { erroInterno } from '../../shared/seguranca.ts';

// Depoimentos exibidos na landing page: apenas feedbacks com autorização explícita.
// Retorna somente os campos de exibição — nunca e-mail, documento ou dados da empresa.
export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const sdk = base44.asServiceRole;

    const registros = await sdk.entities.FeedbackBeta.filter(
      { autoriza_publicacao: true },
      '-criado_em',
      24
    ).catch(() => []);

    const depoimentos = (registros || [])
      .filter(d => d && d.nome_exibicao && d.mensagem)
      .slice(0, 9)
      .map(d => ({
        nome: String(d.nome_exibicao).slice(0, 80),
        cargo: String(d.cargo_exibicao || '').slice(0, 80),
        texto: String(d.mensagem).slice(0, 600),
      }));

    return Response.json({ depoimentos });
  } catch (error) {
    return erroInterno('depoimentosPublicos', error);
  }
}