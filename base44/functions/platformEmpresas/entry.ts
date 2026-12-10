import { exigirSuperAdmin } from '../../shared/plataformaAuth.ts';
import { erroInterno } from '../../shared/seguranca.ts';

const inicioDoMes = () => {
  const agora = new Date();
  return new Date(agora.getFullYear(), agora.getMonth(), 1).toISOString();
};

function statusDe(p: any) {
  if (p.acesso_bloqueado) return 'bloqueado';
  if (!p.ativo) return 'cancelado';
  if (p.trial_ativo) return 'teste';
  return 'ativo';
}

export default async function (req: Request) {
  try {
    const auth: any = await exigirSuperAdmin(req);
    if (auth.erro) return auth.erro;
    const sdk = auth.sdk;

    const body = await req.json().catch(() => ({}));
    const busca = String(body.busca || '').trim().toLowerCase();
    const planoFiltro = String(body.plano || 'todos');
    const statusFiltro = String(body.status || 'todos');
    const ordenar = String(body.ordenar || 'nome');
    const direcao = body.direcao === 'desc' ? 'desc' : 'asc';

    const desde = inicioDoMes();

    const [planos, usuarios, configs, procMes, procUltimo, usoMes, usoUltimo] = await Promise.all([
      sdk.entities.PlanoEmpresa.list('-created_date', 2000),
      sdk.entities.User.list(),
      sdk.entities.ConfiguracaoEmpresa.list('-created_date', 1000),
      sdk.entities.Processo.aggregate({ query: { created_date: { $gte: desde } }, groupBy: 'empresa_id' }),
      sdk.entities.Processo.aggregate({ groupBy: 'empresa_id', max: ['created_date'] }),
      sdk.entities.UsoIA.aggregate({
        query: { created_date: { $gte: desde } },
        groupBy: 'empresa_id',
        sum: ['creditos_estimados'],
      }),
      sdk.entities.UsoIA.aggregate({ groupBy: 'empresa_id', max: ['created_date'] }),
    ]);

    const mapa = (resultado: any) => {
      const m = new Map<string, any>();
      (resultado?.rows || []).forEach((r: any) => m.set(r.empresa_id, r));
      return m;
    };
    const mProcMes = mapa(procMes);
    const mProcUltimo = mapa(procUltimo);
    const mUsoMes = mapa(usoMes);
    const mUsoUltimo = mapa(usoUltimo);

    const donoPorId = new Map(usuarios.map((u: any) => [u.id, u]));
    const configPorEmpresa = new Map(configs.map((c: any) => [c.empresa_id, c]));

    const linhas = planos.map((p: any) => {
      const dono: any = donoPorId.get(p.empresa_id);
      const config: any = configPorEmpresa.get(p.empresa_id);
      const ultimoProc = mProcUltimo.get(p.empresa_id)?.max_created_date;
      const ultimoUso = mUsoUltimo.get(p.empresa_id)?.max_created_date;
      const ultimoAcesso = [ultimoProc, ultimoUso].filter(Boolean).sort().pop() || null;

      return {
        empresa_id: p.empresa_id,
        nome_empresa: config?.nome_empresa || dono?.full_name || '—',
        email_dono: dono?.email || '—',
        plano: p.plano || 'start',
        status: statusDe(p),
        ultimo_acesso: ultimoAcesso,
        usuarios: usuarios.filter((u: any) => u.empresa_id === p.empresa_id || u.id === p.empresa_id).length,
        processos_mes: mProcMes.get(p.empresa_id)?.count || 0,
        creditos_mes: mUsoMes.get(p.empresa_id)?.sum_creditos_estimados || 0,
        limite_creditos: p.creditos_ia_limite ?? 0,
        trial_termina_em: p.trial_termina_em || null,
        criada_em: p.created_date || null,
      };
    });

    const filtradas = linhas.filter((l: any) => {
      if (planoFiltro !== 'todos' && l.plano !== planoFiltro) return false;
      if (statusFiltro !== 'todos' && l.status !== statusFiltro) return false;
      if (busca) {
        const alvo = `${l.nome_empresa} ${l.email_dono} ${l.empresa_id}`.toLowerCase();
        if (!alvo.includes(busca)) return false;
      }
      return true;
    });

    const ordenadas = [...filtradas].sort((a: any, b: any) => {
      let va = a[ordenar];
      let vb = b[ordenar];
      if (ordenar === 'ultimo_acesso') {
        va = va ? new Date(va).getTime() : 0;
        vb = vb ? new Date(vb).getTime() : 0;
      }
      if (typeof va === 'string' && typeof vb === 'string') {
        va = va.toLowerCase();
        vb = vb.toLowerCase();
      }
      if (va === vb) return 0;
      return (va > vb ? 1 : -1) * (direcao === 'desc' ? -1 : 1);
    });

    const resumo = {
      total: linhas.length,
      teste: linhas.filter((l: any) => l.status === 'teste').length,
      ativo: linhas.filter((l: any) => l.status === 'ativo').length,
      bloqueado: linhas.filter((l: any) => l.status === 'bloqueado').length,
      cancelado: linhas.filter((l: any) => l.status === 'cancelado').length,
    };

    return Response.json({ gerado_em: new Date().toISOString(), empresas: ordenadas, resumo });
  } catch (error) {
    return erroInterno('platformEmpresas', error);
  }
}