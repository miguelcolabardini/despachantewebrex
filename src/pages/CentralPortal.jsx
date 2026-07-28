import { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import PageHeader from '@/components/shared/PageHeader';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Globe, Eye, FileUp, Award, Clock, Users, Search,
  TrendingUp, Activity, FileText, PenLine, Copy, ExternalLink, Link2
} from 'lucide-react';
import { format, parseISO, differenceInDays } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { toast } from 'sonner';
import CentralPortalCliente from '@/components/portal/CentralPortalCliente';

export default function CentralPortal() {
  const [search, setSearch] = useState('');
  const [expandedCliente, setExpandedCliente] = useState(null);

  const { data: clientes = [] } = useQuery({
    queryKey: ['clientes_portal'],
    queryFn: () => base44.entities.Cliente.list(),
  });

  const { data: processos = [] } = useQuery({
    queryKey: ['processos_portal'],
    queryFn: () => base44.entities.Processo.list('-created_date', 500),
  });

  const { data: documentos = [] } = useQuery({
    queryKey: ['documentos_portal'],
    queryFn: () => base44.entities.Documento.list('-created_date', 500),
  });

  const { data: assinaturas = [] } = useQuery({
    queryKey: ['assinaturas_portal'],
    queryFn: () => base44.entities.AssinaturaDocumento.list('-created_date', 500),
  });

  const { data: acessos = [] } = useQuery({
    queryKey: ['portal_acessos_central'],
    queryFn: () => base44.entities.PortalAcesso.list('-data_acesso', 500),
  });

  const kpis = useMemo(() => {
    const clientesComToken = clientes.filter(c => c.portal_token).length;
    const clientesAtivos = new Set(acessos.filter(a => a.cliente_id).map(a => a.cliente_id)).size;
    const docsEnviados = documentos.filter(d => d.status === 'enviado' || d.status === 'aprovado').length;
    const assinaturasRealizadas = assinaturas.filter(a => a.status === 'assinado').length;
    const taxaEngajamento = clientes.length > 0 ? Math.round((clientesAtivos / clientes.length) * 100) : 0;
    return {
      totalClientes: clientes.length,
      clientesComToken,
      clientesAtivos,
      docsEnviados,
      assinaturasRealizadas,
      totalAcessos: acessos.length,
      taxaEngajamento,
    };
  }, [clientes, acessos, documentos, assinaturas]);

  const clientesData = useMemo(() => {
    return clientes
      .filter(c => !search || c.nome?.toLowerCase().includes(search.toLowerCase()) || (c.cpf_cnpj || '').includes(search.replace(/\D/g, '')))
      .map(c => {
        const cProcessos = processos.filter(p => p.cliente_id === c.id);
        const cDocs = documentos.filter(d => d.cliente_id === c.id || cProcessos.some(p => p.id === d.processo_id));
        const cAssinaturas = assinaturas.filter(a => a.cliente_id === c.id || cProcessos.some(p => p.id === a.processo_id));
        const cAcessos = acessos.filter(a => a.cliente_id === c.id);
        const ultimoAcesso = cAcessos[0];
        const diasSemAcesso = ultimoAcesso?.data_acesso
          ? differenceInDays(new Date(), parseISO(ultimoAcesso.data_acesso))
          : null;

        return {
          cliente: c,
          processos: cProcessos,
          documentos: cDocs,
          assinaturas: cAssinaturas,
          acessos: cAcessos,
          ultimoAcesso,
          diasSemAcesso,
          temToken: !!c.portal_token,
        };
      })
      .sort((a, b) => {
        if (a.temToken !== b.temToken) return b.temToken ? 1 : -1;
        const aDate = a.ultimoAcesso?.data_acesso || '';
        const bDate = b.ultimoAcesso?.data_acesso || '';
        return bDate.localeCompare(aDate);
      });
  }, [clientes, processos, documentos, assinaturas, acessos, search]);

  const KPI_CARDS = [
    { icon: Users, label: 'Clientes', value: kpis.totalClientes, color: 'bg-blue-500/10 text-blue-400', border: 'border-blue-500/20' },
    { icon: Globe, label: 'Com Portal', value: kpis.clientesComToken, color: 'bg-emerald-500/10 text-emerald-400', border: 'border-emerald-500/20' },
    { icon: TrendingUp, label: 'Taxa de Engajamento', value: `${kpis.taxaEngajamento}%`, color: 'bg-cyan-500/10 text-cyan-400', border: 'border-cyan-500/20' },
    { icon: Eye, label: 'Clientes Ativos', value: kpis.clientesAtivos, color: 'bg-indigo-500/10 text-indigo-400', border: 'border-indigo-500/20' },
    { icon: FileUp, label: 'Docs Enviados', value: kpis.docsEnviados, color: 'bg-amber-500/10 text-amber-400', border: 'border-amber-500/20' },
    { icon: Award, label: 'Assinaturas', value: kpis.assinaturasRealizadas, color: 'bg-purple-500/10 text-purple-400', border: 'border-purple-500/20' },
  ];

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <PageHeader title="Central do Portal" subtitle="Visão completa por cliente — processos, documentos, assinaturas e atividade" />

      {/* KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        {KPI_CARDS.map((k, i) => (
          <Card key={i} className={`p-4 border ${k.border} hover:shadow-premium-lg transition-all`}>
            <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${k.color} mb-3`}>
              <k.icon className="w-4 h-4" />
            </div>
            <p className="text-2xl font-bold text-foreground">{k.value}</p>
            <p className="text-xs text-muted-foreground">{k.label}</p>
          </Card>
        ))}
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input
          placeholder="Buscar por nome do cliente ou CPF..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="pl-9 h-11"
        />
      </div>

      {/* Resumo de atividade */}
      {kpis.totalAcessos > 0 && (
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Activity className="w-3.5 h-3.5" />
          <span>{kpis.totalAcessos} acessos registrados no portal</span>
          {kpis.clientesAtivos > 0 && (
            <>
              <span className="mx-1">•</span>
              <span>{kpis.clientesAtivos} cliente(s) ativo(s) nos últimos 30 dias</span>
            </>
          )}
        </div>
      )}

      {/* Cliente cards */}
      <div className="space-y-3">
        {clientesData.length === 0 ? (
          <Card className="p-12 text-center">
            <div className="w-16 h-16 rounded-2xl bg-muted flex items-center justify-center mx-auto mb-4">
              <Users className="w-8 h-8 text-muted-foreground opacity-40" />
            </div>
            <p className="text-sm font-medium text-muted-foreground">Nenhum cliente encontrado</p>
            <p className="text-xs text-muted-foreground mt-1">Cadastre clientes para gerenciar o portal deles.</p>
          </Card>
        ) : (
          clientesData.map(cd => (
            <CentralPortalCliente
              key={cd.cliente.id}
              data={cd}
              expanded={expandedCliente === cd.cliente.id}
              onToggle={() => setExpandedCliente(expandedCliente === cd.cliente.id ? null : cd.cliente.id)}
            />
          ))
        )}
      </div>
    </div>
  );
}