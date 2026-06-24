import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import PageHeader from '@/components/shared/PageHeader';
import { CardSection, MiniKpi, EmptyState } from '@/components/dashboard/DashboardCards';
import { Globe, Eye, FileUp, PenLine, Clock, Users, TrendingUp, FileText, Award } from 'lucide-react';
import { format, parseISO, subDays } from 'date-fns';
import { ptBR } from 'date-fns/locale';

export default function CentralPortal() {
  const { data: acessos = [] } = useQuery({
    queryKey: ['portal_acessos'],
    queryFn: () => base44.entities.PortalAcesso.list('-created_date', 1000),
  });

  const { data: documentos = [] } = useQuery({
    queryKey: ['documentos_portal'],
    queryFn: () => base44.entities.Documento.list('-created_date', 1000),
  });

  const { data: assinaturas = [] } = useQuery({
    queryKey: ['assinaturas_portal'],
    queryFn: () => base44.entities.AssinaturaDocumento.list('-created_date', 1000),
  });

  const { data: processos = [] } = useQuery({
    queryKey: ['processos_portal'],
    queryFn: () => base44.entities.Processo.list('-created_date', 1000),
  });

  const { data: clientes = [] } = useQuery({
    queryKey: ['clientes_portal'],
    queryFn: () => base44.entities.Cliente.list(),
  });

  const hoje = new Date();
  const hojeStr = format(hoje, 'yyyy-MM-dd');
  const ontemStr = format(subDays(hoje, 1), 'yyyy-MM-dd');
  const semanaStr = format(subDays(hoje, 7), 'yyyy-MM-dd');

  // KPIs principais
  const totalAcessos = acessos.length;
  const clientesUnicos = new Set(acessos.filter(a => a.cliente_id).map(a => a.cliente_id)).size;
  const docsEnviados = documentos.filter(d => d.status === 'enviado' || d.status === 'aprovado').length;
  const assinaturasRealizadas = assinaturas.filter(a => a.status === 'assinado').length;
  const docsPendentes = documentos.filter(d => d.status === 'pendente').length;
  const assinaturasPendentes = assinaturas.filter(a => a.status === 'pendente' || a.status === 'visualizado').length;

  // Acessos por ação
  const porAcao = {
    visualizacao_portal: acessos.filter(a => a.acao === 'visualizacao_portal').length,
    download_documento: acessos.filter(a => a.acao === 'download_documento').length,
    upload_documento: acessos.filter(a => a.acao === 'upload_documento').length,
    assinatura_visualizada: acessos.filter(a => a.acao === 'assinatura_visualizada').length,
    assinatura_realizada: acessos.filter(a => a.acao === 'assinatura_realizada').length,
  };

  // Acessos hoje e últimas 24h
  const acessosHoje = acessos.filter(a => {
    const data = a.data_acesso || a.created_date;
    return data && data.startsWith(hojeStr);
  }).length;

  const acessos24h = acessos.filter(a => {
    const data = a.data_acesso || a.created_date;
    return data && data >= format(subDays(hoje, 1), "yyyy-MM-dd'T'HH:mm:ss");
  }).length;

  // Processos com mais acessos
  const contagemProcessos = {};
  acessos.forEach(a => {
    if (a.processo_id) contagemProcessos[a.processo_id] = (contagemProcessos[a.processo_id] || 0) + 1;
  });
  const topProcessos = Object.entries(contagemProcessos)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([pid, count]) => {
      const p = processos.find(pr => pr.id === pid);
      const c = clientes.find(cl => cl.id === p?.cliente_id);
      return {
        numero: p?.numero || pid.slice(-6).toUpperCase(),
        cliente: c?.nome || '—',
        acessos: count,
      };
    });

  // Clientes que mais acessaram
  const contagemClientes = {};
  acessos.forEach(a => {
    if (a.cliente_id) contagemClientes[a.cliente_id] = (contagemClientes[a.cliente_id] || 0) + 1;
  });
  const topClientes = Object.entries(contagemClientes)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([cid, count]) => ({
      nome: clientes.find(c => c.id === cid)?.nome || '—',
      acessos: count,
    }));

  // Último acesso
  const ultimoAcesso = acessos[0];

  // Documentos enviados esta semana
  const docsSemana = documentos.filter(d => {
    const data = d.enviado_em || d.created_date;
    return data && data >= semanaStr;
  }).length;

  // Assinaturas realizadas esta semana
  const assinaturasSemana = assinaturas.filter(a => {
    if (a.status !== 'assinado') return false;
    const data = a.assinado_em || a.created_date;
    return data && data >= semanaStr;
  }).length;

  // Atividade recente
  const atividadeRecente = acessos.slice(0, 10);

  const acaoLabels = {
    visualizacao_portal: 'Visualizou o portal',
    download_documento: 'Baixou documento',
    upload_documento: 'Enviou documento',
    assinatura_visualizada: 'Visualizou assinatura',
    assinatura_realizada: 'Assinou documento',
  };

  const acaoIcons = {
    visualizacao_portal: Eye,
    download_documento: FileText,
    upload_documento: FileUp,
    assinatura_visualizada: PenLine,
    assinatura_realizada: Award,
  };

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <PageHeader title="Central do Portal" subtitle="Monitoramento de acessos e engajamento dos clientes" />

      {/* KPIs principais */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 mb-6">
        <div className="bg-card rounded-xl border border-border p-4 shadow-sm">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-8 h-8 rounded-lg bg-blue-100 flex items-center justify-center">
              <Eye className="w-4 h-4 text-blue-600" />
            </div>
          </div>
          <p className="text-2xl font-bold text-foreground">{totalAcessos}</p>
          <p className="text-xs text-muted-foreground">Total de acessos</p>
        </div>
        <div className="bg-card rounded-xl border border-border p-4 shadow-sm">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-8 h-8 rounded-lg bg-emerald-100 flex items-center justify-center">
              <Users className="w-4 h-4 text-emerald-600" />
            </div>
          </div>
          <p className="text-2xl font-bold text-foreground">{clientesUnicos}</p>
          <p className="text-xs text-muted-foreground">Clientes ativos</p>
        </div>
        <div className="bg-card rounded-xl border border-border p-4 shadow-sm">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-8 h-8 rounded-lg bg-cyan-100 flex items-center justify-center">
              <FileUp className="w-4 h-4 text-cyan-600" />
            </div>
          </div>
          <p className="text-2xl font-bold text-foreground">{docsEnviados}</p>
          <p className="text-xs text-muted-foreground">Docs enviados</p>
        </div>
        <div className="bg-card rounded-xl border border-border p-4 shadow-sm">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-8 h-8 rounded-lg bg-purple-100 flex items-center justify-center">
              <Award className="w-4 h-4 text-purple-600" />
            </div>
          </div>
          <p className="text-2xl font-bold text-foreground">{assinaturasRealizadas}</p>
          <p className="text-xs text-muted-foreground">Assinaturas</p>
        </div>
        <div className="bg-card rounded-xl border border-border p-4 shadow-sm">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-8 h-8 rounded-lg bg-amber-100 flex items-center justify-center">
              <Clock className="w-4 h-4 text-amber-600" />
            </div>
          </div>
          <p className="text-2xl font-bold text-foreground">{docsPendentes}</p>
          <p className="text-xs text-muted-foreground">Docs pendentes</p>
        </div>
        <div className="bg-card rounded-xl border border-border p-4 shadow-sm">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-8 h-8 rounded-lg bg-orange-100 flex items-center justify-center">
              <PenLine className="w-4 h-4 text-orange-600" />
            </div>
          </div>
          <p className="text-2xl font-bold text-foreground">{assinaturasPendentes}</p>
          <p className="text-xs text-muted-foreground">Assin. pendentes</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        {/* Acessos por ação */}
        <CardSection icon={Globe} iconColor="text-blue-600" iconBg="bg-blue-100" title="Acessos por Tipo de Ação">
          <div className="space-y-3">
            {Object.entries(porAcao).map(([acao, count]) => {
              const Icon = acaoIcons[acao] || Eye;
              const pct = totalAcessos > 0 ? Math.round((count / totalAcessos) * 100) : 0;
              return (
                <div key={acao}>
                  <div className="flex items-center justify-between mb-1">
                    <div className="flex items-center gap-2">
                      <Icon className="w-3.5 h-3.5 text-muted-foreground" />
                      <span className="text-sm text-foreground">{acaoLabels[acao]}</span>
                    </div>
                    <span className="text-sm font-semibold text-foreground">{count}</span>
                  </div>
                  <div className="w-full h-1.5 bg-muted rounded-full overflow-hidden">
                    <div className="h-full bg-primary rounded-full transition-all" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </CardSection>

        {/* Resumo rápido */}
        <CardSection icon={TrendingUp} iconColor="text-emerald-600" iconBg="bg-emerald-100" title="Resumo de Atividade">
          <div className="grid grid-cols-2 gap-3">
            <MiniKpi label="Acessos hoje" value={acessosHoje} color="blue" />
            <MiniKpi label="Acessos 24h" value={acessos24h} color="cyan" />
            <MiniKpi label="Docs enviados (semana)" value={docsSemana} color="green" />
            <MiniKpi label="Assinaturas (semana)" value={assinaturasSemana} color="purple" />
          </div>
          {ultimoAcesso && (
            <div className="mt-4 p-3 rounded-lg bg-muted/50">
              <p className="text-xs text-muted-foreground mb-1">Último acesso registrado</p>
              <p className="text-sm font-medium text-foreground">
                {acaoLabels[ultimoAcesso.acao] || ultimoAcesso.acao}
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">
                {ultimoAcesso.data_acesso
                  ? format(parseISO(ultimoAcesso.data_acesso), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })
                  : '—'}
              </p>
            </div>
          )}
        </CardSection>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        {/* Processos com mais acessos */}
        <CardSection icon={FileText} iconColor="text-blue-600" iconBg="bg-blue-100" title="Processos com Mais Acessos">
          {topProcessos.length === 0 ? (
            <EmptyState icon={Eye} text="Nenhum acesso registrado ainda." />
          ) : (
            <div className="space-y-2">
              {topProcessos.map((p, i) => (
                <div key={i} className="flex items-center gap-3 p-2 rounded-lg bg-muted/30">
                  <span className="text-xs font-bold text-muted-foreground w-6">#{i + 1}</span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-foreground truncate">#{p.numero}</p>
                    <p className="text-xs text-muted-foreground truncate">{p.cliente}</p>
                  </div>
                  <span className="text-sm font-semibold text-primary flex items-center gap-1">
                    <Eye className="w-3 h-3" /> {p.acessos}
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardSection>

        {/* Clientes que mais acessaram */}
        <CardSection icon={Users} iconColor="text-emerald-600" iconBg="bg-emerald-100" title="Clientes que Mais Acessaram">
          {topClientes.length === 0 ? (
            <EmptyState icon={Users} text="Nenhum acesso registrado ainda." />
          ) : (
            <div className="space-y-2">
              {topClientes.map((c, i) => (
                <div key={i} className="flex items-center gap-3 p-2 rounded-lg bg-muted/30">
                  <span className="text-xs font-bold text-muted-foreground w-6">#{i + 1}</span>
                  <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                    <span className="text-xs font-bold text-primary">{c.nome.charAt(0).toUpperCase()}</span>
                  </div>
                  <p className="text-sm font-medium text-foreground truncate flex-1">{c.nome}</p>
                  <span className="text-sm font-semibold text-primary flex items-center gap-1">
                    <Eye className="w-3 h-3" /> {c.acessos}
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardSection>
      </div>

      {/* Atividade recente */}
      <div className="bg-card rounded-xl border border-border shadow-sm">
        <div className="px-5 py-4 border-b border-border">
          <h2 className="text-sm font-semibold flex items-center gap-2">
            <Clock className="w-4 h-4 text-primary" /> Atividade Recente
          </h2>
        </div>
        <div className="divide-y divide-border max-h-96 overflow-y-auto">
          {atividadeRecente.length === 0 ? (
            <div className="py-12 text-center text-muted-foreground text-sm">Nenhuma atividade registrada.</div>
          ) : (
            atividadeRecente.map((a, i) => {
              const Icon = acaoIcons[a.acao] || Eye;
              const proc = processos.find(p => p.id === a.processo_id);
              const cli = clientes.find(c => c.id === a.cliente_id);
              return (
                <div key={i} className="flex items-center gap-3 px-5 py-3">
                  <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center flex-shrink-0">
                    <Icon className="w-4 h-4 text-muted-foreground" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-foreground">
                      {acaoLabels[a.acao] || a.acao}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {cli?.nome || '—'} {proc && `• #${proc.numero || proc.id.slice(-6).toUpperCase()}`}
                    </p>
                  </div>
                  <span className="text-xs text-muted-foreground flex-shrink-0">
                    {a.data_acesso
                      ? format(parseISO(a.data_acesso), 'dd/MM HH:mm', { locale: ptBR })
                      : ''}
                  </span>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}