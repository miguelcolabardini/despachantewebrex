import PlatformSectionCard from '@/components/platform/PlatformSectionCard';
import { AlertTriangle, Clock, TrendingDown } from 'lucide-react';
import { safeFormat } from '@/utils/platformData';

const RISCO_CONFIG = {
  alto: { color: 'text-red-400', bg: 'bg-red-500/10', border: 'border-red-500/20', label: 'Alto risco' },
  medio: { color: 'text-amber-400', bg: 'bg-amber-500/10', border: 'border-amber-500/20', label: 'Risco médio' },
};

export default function ChurnRiskCard({ companies, usuarios }) {
  return (
    <PlatformSectionCard
      icon={AlertTriangle}
      title="Risco de Churn"
      subtitle="Empresas inativas ou com baixo engajamento"
      className={companies.length > 0 ? 'border-red-500/20' : ''}
    >
      {companies.length > 0 ? (
        <div className="space-y-2 max-h-80 overflow-y-auto scrollbar-thin">
          {companies.map(empresa => {
            const owner = usuarios.find(u => u.id === empresa.empresaId);
            const config = RISCO_CONFIG[empresa.risco] || RISCO_CONFIG.medio;
            return (
              <div key={empresa.empresaId} className={`p-3 rounded-lg ${config.bg} border ${config.border}`}>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-sm font-medium text-slate-200 truncate">{owner?.full_name || owner?.email || empresa.empresaId?.slice(0, 12)}</span>
                  <span className={`text-[10px] px-2 py-0.5 rounded-full ${config.bg} ${config.color} font-medium`}>{config.label}</span>
                </div>
                <div className="flex items-center gap-4 text-xs text-slate-400">
                  <span className="flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {empresa.diasInativo >= 999 ? 'Nunca acessou' : `${empresa.diasInativo} dias inativo`}
                  </span>
                  <span className="flex items-center gap-1">
                    <TrendingDown className="w-3 h-3" />
                    Score: {empresa.score}
                  </span>
                  <span>{empresa.totalExecucoes} execuções</span>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="flex items-center gap-2 text-sm text-slate-500 py-4">
          <AlertTriangle className="w-4 h-4 text-emerald-400" />
          <span>Nenhuma empresa em risco de churn.</span>
        </div>
      )}
    </PlatformSectionCard>
  );
}