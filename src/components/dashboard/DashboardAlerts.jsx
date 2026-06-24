import { Link } from 'react-router-dom';
import { Card } from '@/components/ui/card';
import { AlertTriangle, Clock, FileX, PenLine, CreditCard, CheckCircle2, ArrowRight } from 'lucide-react';

function AlertItem({ icon: Icon, label, count, path, color }) {
  const colorMap = {
    danger: 'text-destructive bg-destructive/5 border-destructive/20',
    warning: 'text-warning bg-warning/5 border-warning/20',
    highlight: 'text-highlight bg-highlight/5 border-highlight/20',
    purple: 'text-purple-500 bg-purple-500/5 border-purple-500/20',
  };

  return (
    <Link
      to={path}
      className={`flex items-center gap-3 p-3 rounded-lg border ${colorMap[color]} hover:shadow-sm transition-all group`}
    >
      <div className={`w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 ${colorMap[color].split(' ')[1]}`}>
        <Icon className="w-4 h-4" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-foreground">{label}</p>
      </div>
      <span className="text-lg font-bold text-foreground">{count}</span>
      <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:translate-x-0.5 transition-transform" />
    </Link>
  );
}

export default function DashboardAlerts({ vencendo, docsRejeitados, assinaturasPendentes, cobrancasVencidas }) {
  const hasAlerts = vencendo > 0 || docsRejeitados > 0 || assinaturasPendentes > 0 || cobrancasVencidas > 0;

  return (
    <Card className="p-4 sm:p-5 shadow-premium">
      <div className="flex items-center gap-2 mb-4">
        <div className="w-8 h-8 rounded-lg bg-warning/10 flex items-center justify-center">
          <AlertTriangle className="w-4 h-4 text-warning" />
        </div>
        <div>
          <h3 className="text-sm font-semibold text-foreground">Central de Alertas</h3>
          <p className="text-xs text-muted-foreground">Itens que precisam da sua atenção</p>
        </div>
      </div>

      {hasAlerts ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {vencendo > 0 && (
            <AlertItem icon={Clock} label="Processos próximos do vencimento" count={vencendo} path="/app/processos" color="warning" />
          )}
          {docsRejeitados > 0 && (
            <AlertItem icon={FileX} label="Documentos rejeitados" count={docsRejeitados} path="/app/documentos" color="danger" />
          )}
          {assinaturasPendentes > 0 && (
            <AlertItem icon={PenLine} label="Assinaturas pendentes" count={assinaturasPendentes} path="/app/processos" color="purple" />
          )}
          {cobrancasVencidas > 0 && (
            <AlertItem icon={CreditCard} label="Cobranças vencidas" count={cobrancasVencidas} path="/app/financeiro" color="danger" />
          )}
        </div>
      ) : (
        <div className="flex items-center gap-3 p-4 rounded-lg bg-success/5 border border-success/20">
          <CheckCircle2 className="w-5 h-5 text-success flex-shrink-0" />
          <p className="text-sm text-foreground">Tudo em ordem! Nenhum alerta pendente no momento.</p>
        </div>
      )}
    </Card>
  );
}