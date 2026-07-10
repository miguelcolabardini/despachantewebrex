import { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { useAuth } from '@/lib/AuthContext';
import PageHeader from '@/components/shared/PageHeader';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Bell, Globe, AlertTriangle } from 'lucide-react';
import SistemaAlerts from '@/components/notificacoes/SistemaAlerts';
import PortalTimeline from '@/components/notificacoes/PortalTimeline';

export default function CentralNotificacoes() {
  const { user } = useAuth();
  const [tab, setTab] = useState('sistema');

  const { data: processos = [] } = useQuery({
    queryKey: ['processos'],
    queryFn: () => base44.entities.Processo.list('-created_date', 200),
  });

  const { data: cobrancas = [] } = useQuery({
    queryKey: ['cobrancas'],
    queryFn: () => base44.entities.Cobranca.list('-created_date', 200),
  });

  const { data: documentos = [] } = useQuery({
    queryKey: ['documentos'],
    queryFn: () => base44.entities.Documento.list('-created_date', 200),
  });

  const { data: assinaturas = [] } = useQuery({
    queryKey: ['assinaturas'],
    queryFn: () => base44.entities.AssinaturaDocumento.list('-created_date', 200),
  });

  const { data: clientes = [] } = useQuery({
    queryKey: ['clientes'],
    queryFn: () => base44.entities.Cliente.list(),
  });

  const { data: notificacoes = [] } = useQuery({
    queryKey: ['historico_notificacoes'],
    queryFn: () => base44.entities.HistoricoNotificacao.list('-created_date', 500),
  });

  const { data: portalAcessos = [] } = useQuery({
    queryKey: ['portal_acessos'],
    queryFn: () => base44.entities.PortalAcesso.list('-data_acesso', 200),
  });

  // Filtrar acessos do portal por processos da empresa (multi-tenant)
  const empresaProcessoIds = useMemo(
    () => new Set(processos.map(p => p.id)),
    [processos]
  );

  const portalAcessosFiltrados = useMemo(
    () => portalAcessos.filter(a => a.processo_id && empresaProcessoIds.has(a.processo_id)),
    [portalAcessos, empresaProcessoIds]
  );

  // Contadores para as abas
  const sistemaCount = useMemo(() => {
    const hoje = new Date();
    const prazos = processos.filter(p => {
      if (['finalizado', 'cancelado'].includes(p.status) || !p.prazo_estimado) return false;
      const diff = (new Date(p.prazo_estimado) - hoje) / 86400000;
      return diff <= 7;
    }).length;
    const cobrancasVencidas = cobrancas.filter(c =>
      c.status === 'pendente' && c.vencimento && new Date(c.vencimento) < hoje
    ).length;
    const docsPend = documentos.filter(d => d.status === 'pendente' || !d.status).length;
    const assinaturasPend = assinaturas.filter(a => a.status === 'pendente').length;
    return prazos + cobrancasVencidas + docsPend + assinaturasPend;
  }, [processos, cobrancas, documentos, assinaturas]);

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <PageHeader
        title="Central de Notificações"
        subtitle="Acompanhe alertas do sistema e atividade do portal em um só lugar"
      />

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="grid grid-cols-2 w-full max-w-md mb-6">
          <TabsTrigger value="sistema" className="gap-2">
            <AlertTriangle className="w-4 h-4" />
            Sistema
            {sistemaCount > 0 && (
              <span className="ml-1 text-[10px] bg-destructive text-destructive-foreground px-1.5 py-0.5 rounded-full font-bold">
                {sistemaCount}
              </span>
            )}
          </TabsTrigger>
          <TabsTrigger value="portal" className="gap-2">
            <Globe className="w-4 h-4" />
            Portal
            {portalAcessosFiltrados.length > 0 && (
              <span className="ml-1 text-[10px] bg-primary text-primary-foreground px-1.5 py-0.5 rounded-full font-bold">
                {portalAcessosFiltrados.length}
              </span>
            )}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="sistema">
          <SistemaAlerts
            processos={processos}
            cobrancas={cobrancas}
            documentos={documentos}
            assinaturas={assinaturas}
            clientes={clientes}
            notificacoes={notificacoes}
          />
        </TabsContent>

        <TabsContent value="portal">
          <PortalTimeline
            acessos={portalAcessosFiltrados}
            processos={processos}
            clientes={clientes}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}