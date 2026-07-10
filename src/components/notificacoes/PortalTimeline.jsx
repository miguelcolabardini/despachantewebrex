import { useMemo, useState } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  Eye, Upload, PenLine, CheckCircle, Globe, Clock, Filter, User
} from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';

const ACAO_CONFIG = {
  visualizacao_portal: { icon: Eye, label: 'Acesso ao Portal', color: 'text-blue-500 bg-blue-50' },
  upload_documento: { icon: Upload, label: 'Documento Enviado', color: 'text-emerald-500 bg-emerald-50' },
  assinatura_visualizada: { icon: PenLine, label: 'Assinatura Visualizada', color: 'text-amber-500 bg-amber-50' },
  assinatura_realizada: { icon: CheckCircle, label: 'Documento Assinado', color: 'text-green-500 bg-green-50' },
  download_documento: { icon: Globe, label: 'Download de Documento', color: 'text-purple-500 bg-purple-50' },
};

const FILTROS = [
  { value: 'todos', label: 'Todos' },
  { value: 'visualizacao_portal', label: 'Acessos' },
  { value: 'upload_documento', label: 'Uploads' },
  { value: 'assinatura_realizada', label: 'Assinaturas' },
];

export default function PortalTimeline({ acessos, processos, clientes }) {
  const [filtro, setFiltro] = useState('todos');

  const clienteMap = useMemo(
    () => Object.fromEntries((clientes || []).map(c => [c.id, c])),
    [clientes]
  );
  const processoMap = useMemo(
    () => Object.fromEntries((processos || []).map(p => [p.id, p])),
    [processos]
  );

  const filtered = useMemo(() => {
    return (acessos || [])
      .filter(a => filtro === 'todos' || a.acao === filtro)
      .sort((a, b) => (b.data_acesso || '').localeCompare(a.data_acesso || ''));
  }, [acessos, filtro]);

  function getClienteNome(clienteId, processoId) {
    if (clienteId && clienteMap[clienteId]) return clienteMap[clienteId].nome;
    const proc = processoId ? processoMap[processoId] : null;
    if (proc?.cliente_id && clienteMap[proc.cliente_id]) return clienteMap[proc.cliente_id].nome;
    return '—';
  }

  function getProcessoNum(processoId) {
    const p = processoId ? processoMap[processoId] : null;
    return p?.numero || (processoId || '').slice(-6).toUpperCase();
  }

  const stats = useMemo(() => {
    const total = (acessos || []).length;
    const acessos_hoje = (acessos || []).filter(a => {
      if (!a.data_acesso) return false;
      const d = new Date(a.data_acesso);
      const hoje = new Date();
      return d.toDateString() === hoje.toDateString();
    }).length;
    const uploads = (acessos || []).filter(a => a.acao === 'upload_documento').length;
    const assinaturas = (acessos || []).filter(a => a.acao === 'assinatura_realizada').length;
    return { total, acessos_hoje, uploads, assinaturas };
  }, [acessos]);

  return (
    <div className="space-y-4">
      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { icon: Globe, label: 'Total de Acessos', value: stats.total, color: 'bg-blue-50 text-blue-600' },
          { icon: Clock, label: 'Acessos Hoje', value: stats.acessos_hoje, color: 'bg-amber-50 text-amber-600' },
          { icon: Upload, label: 'Uploads', value: stats.uploads, color: 'bg-emerald-50 text-emerald-600' },
          { icon: CheckCircle, label: 'Assinaturas', value: stats.assinaturas, color: 'bg-green-50 text-green-600' },
        ].map((s, i) => (
          <Card key={i} className="p-4 shadow-premium">
            <div className="flex items-center gap-2 mb-1.5">
              <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${s.color}`}>
                <s.icon className="w-4 h-4" />
              </div>
              <p className="text-xs text-muted-foreground">{s.label}</p>
            </div>
            <p className="text-2xl font-bold text-foreground">{s.value}</p>
          </Card>
        ))}
      </div>

      {/* Filtros */}
      <div className="flex gap-2 flex-wrap">
        {FILTROS.map(f => (
          <button
            key={f.value}
            onClick={() => setFiltro(f.value)}
            className={`text-xs font-medium px-3 py-1.5 rounded-full transition-colors ${
              filtro === f.value ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:bg-muted/80'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Timeline */}
      <Card className="shadow-premium">
        <div className="flex items-center gap-2 px-5 py-3 border-b border-border">
          <Globe className="w-4 h-4 text-primary" />
          <h3 className="text-sm font-semibold">Atividade do Portal</h3>
          <span className="text-xs text-muted-foreground">({filtered.length})</span>
        </div>

        {filtered.length === 0 ? (
          <div className="py-14 text-center text-muted-foreground">
            <Globe className="w-10 h-10 mx-auto mb-3 opacity-30" />
            <p className="font-medium text-sm">Nenhuma atividade no portal</p>
            <p className="text-xs mt-1">As atividades dos clientes no portal aparecerão aqui.</p>
          </div>
        ) : (
          <div className="divide-y divide-border max-h-[600px] overflow-y-auto scrollbar-thin">
            {filtered.map(a => {
              const config = ACAO_CONFIG[a.acao] || { icon: Globe, label: a.acao, color: 'text-gray-500 bg-gray-50' };
              const Icon = config.icon;
              return (
                <div key={a.id} className="px-5 py-3.5 hover:bg-muted/30 transition-colors">
                  <div className="flex items-start gap-3">
                    <div className={`w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 ${config.color}`}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-medium text-foreground">{config.label}</span>
                        <span className="text-xs text-muted-foreground">•</span>
                        <span className="text-xs text-muted-foreground flex items-center gap-1">
                          <User className="w-3 h-3" />
                          {getClienteNome(a.cliente_id, a.processo_id)}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 mt-0.5 text-xs text-muted-foreground">
                        <span>Proc: {getProcessoNum(a.processo_id)}</span>
                        {a.data_acesso && (
                          <span>{format(parseISO(a.data_acesso), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}</span>
                        )}
                        {a.ip && a.ip !== 'desconhecido' && <span>IP: {a.ip}</span>}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}