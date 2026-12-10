import { exigirSuperAdmin } from '../../shared/plataformaAuth.ts';
import { erroInterno } from '../../shared/seguranca.ts';

const SETE_DIAS = 7 * 86400000;

export default async function (req: Request) {
  try {
    const auth: any = await exigirSuperAdmin(req);
    if (auth.erro) return auth.erro;
    const sdk = auth.sdk;

    const body = await req.json().catch(() => ({}));
    const categoriaFiltro = String(body.categoria || 'todas');
    const empresaFiltro = String(body.empresa_id || '');
    const de = body.de ? new Date(body.de) : null;
    const ate = body.ate ? new Date(`${body.ate}T23:59:59`) : null;

    const agora = new Date();
    const ha30dias = new Date(agora.getTime() - 30 * 86400000).toISOString();

    const [auditoria, documentos, tentativas, convites, usuarios, integracoes] = await Promise.all([
      sdk.entities.LogAuditoria.list('-data_hora', 1000),
      sdk.entities.Documento.filter({ estado_compartilhamento: 'compartilhado' }, '-created_date', 500),
      sdk.entities.ControleTentativa.list('-created_date', 300),
      sdk.entities.ConviteBeta.list('-created_date', 500),
      sdk.entities.User.list(),
      sdk.entities.LogIntegracao.filter({ status: 'erro' }, '-created_date', 300),
    ]);

    const eventos: any[] = auditoria.map((a: any) => ({
      id: a.id,
      categoria: a.categoria,
      acao: a.acao,
      descricao: a.descricao || a.acao,
      ator: a.ator_email || '—',
      empresa_id: a.empresa_id || '',
      empresa_nome: a.empresa_nome || '',
      data_hora: a.data_hora,
      origem: 'auditoria',
    }));

    // Links do Drive ativos há mais de 7 dias
    documentos
      .filter((d: any) => d.compartilhado_em && agora.getTime() - new Date(d.compartilhado_em).getTime() > SETE_DIAS)
      .forEach((d: any) => {
        eventos.push({
          id: `drive-${d.id}`,
          categoria: 'drive',
          acao: 'link_ativo_longo',
          descricao: `Link público ativo há mais de 7 dias no documento "${d.nome || 'sem nome'}"`,
          ator: '—',
          empresa_id: d.empresa_id || '',
          empresa_nome: '',
          data_hora: d.compartilhado_em,
          origem: 'derivado',
        });
      });

    // Códigos de portal bloqueados por tentativas
    tentativas
      .filter((t: any) => t.bloqueado_ate && new Date(t.bloqueado_ate) > agora)
      .forEach((t: any) => {
        eventos.push({
          id: `portal-${t.id}`,
          categoria: 'portal',
          acao: 'portal_bloqueado',
          descricao: `Acesso ao portal bloqueado por excesso de tentativas (${t.tentativas || 0} tentativas)`,
          ator: '—',
          empresa_id: '',
          empresa_nome: '',
          data_hora: t.bloqueado_ate,
          origem: 'derivado',
        });
      });

    // Convites de acesso antecipado expirados
    convites
      .filter((c: any) => c.status === 'pendente' && c.validade && new Date(c.validade) < agora)
      .forEach((c: any) => {
        eventos.push({
          id: `convite-${c.id}`,
          categoria: 'convite',
          acao: 'convite_expirado',
          descricao: 'Convite de acesso antecipado expirou sem ser aceito',
          ator: c.email || '—',
          empresa_id: '',
          empresa_nome: c.nome_empresa || '',
          data_hora: c.validade,
          origem: 'derivado',
        });
      });

    // Usuários sem verificação em duas etapas
    const semMfa = usuarios.filter((u: any) => u.data?.mfa_enabled !== true).length;
    if (semMfa > 0) {
      eventos.push({
        id: 'mfa-agregado',
        categoria: 'mfa',
        acao: 'usuarios_sem_mfa',
        descricao: `${semMfa} de ${usuarios.length} usuários sem verificação em duas etapas habilitada`,
        ator: '—',
        empresa_id: '',
        empresa_nome: '',
        data_hora: agora.toISOString(),
        origem: 'derivado',
      });
    }

    // Erros de integração nos últimos 30 dias
    integracoes
      .filter((l: any) => (l.created_date || l.data_evento) >= ha30dias)
      .forEach((l: any) => {
        eventos.push({
          id: `integracao-${l.id}`,
          categoria: 'sistema',
          acao: 'integracao_falhou',
          descricao: `${l.acao || 'Integração'} falhou: ${(l.detalhes || '').slice(0, 160)}`,
          ator: '—',
          empresa_id: l.empresa_id || '',
          empresa_nome: '',
          data_hora: l.created_date || l.data_evento,
          origem: 'derivado',
        });
      });

    const filtrados = eventos
      .filter((e: any) => (categoriaFiltro === 'todas' ? true : e.categoria === categoriaFiltro))
      .filter((e: any) => (empresaFiltro ? e.empresa_id === empresaFiltro : true))
      .filter((e: any) => {
        if (!e.data_hora) return false;
        const d = new Date(e.data_hora);
        if (isNaN(d.getTime())) return false;
        if (de && d < de) return false;
        if (ate && d > ate) return false;
        return true;
      })
      .sort((a: any, b: any) => new Date(b.data_hora).getTime() - new Date(a.data_hora).getTime())
      .slice(0, 500);

    const resumo: Record<string, number> = {};
    eventos.forEach((e: any) => {
      resumo[e.categoria] = (resumo[e.categoria] || 0) + 1;
    });

    return Response.json({ gerado_em: agora.toISOString(), eventos: filtrados, resumo });
  } catch (error) {
    return erroInterno('platformSeguranca', error);
  }
}