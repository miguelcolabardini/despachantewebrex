import PlatformSectionCard from '@/components/platform/PlatformSectionCard';
import { Heart, TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { PLANOS_INFO, safeFormat } from '@/utils/platformData';

const SCORE_COLORS = {
  excelente: { text: 'text-emerald-400', bg: 'bg-emerald-500', light: 'bg-emerald-500/10', label: 'Excelente' },
  bom: { text: 'text-blue-400', bg: 'bg-blue-500', light: 'bg-blue-500/10', label: 'Bom' },
  atencao: { text: 'text-amber-400', bg: 'bg-amber-500', light: 'bg-amber-500/10', label: 'Atenção' },
  critico: { text: 'text-red-400', bg: 'bg-red-500', light: 'bg-red-500/10', label: 'Crítico' },
  sem_dados: { text: 'text-slate-500', bg: 'bg-slate-600', light: 'bg-slate-500/10', label: 'Sem dados' },
};

export default function HealthScoreCard({ companies, usuarios }) {
  const sorted = [...companies].sort((a, b) => a.health.score - b.health.score);

  return (
    <PlatformSectionCard icon={Heart} title="Health Score por Empresa" subtitle="Saúde operacional baseada em atividade, uso e eficiência">
      {sorted.length > 0 ? (
        <div className="space-y-2 max-h-80 overflow-y-auto scrollbar-thin">
          {sorted.map(({ plano, ownerName, health }) => {
            const colors = SCORE_COLORS[health.level] || SCORE_COLORS.sem_dados;
            return (
              <div key={plano.empresa_id} className="flex items-center gap-3 p-2.5 rounded-lg hover:bg-slate-800/50">
                <div className="relative w-10 h-10 flex-shrink-0">
                  <svg className="w-10 h-10 -rotate-90" viewBox="0 0 36 36">
                    <circle cx="18" cy="18" r="15" fill="none" stroke="rgb(30 41 59)" strokeWidth="3" />
                    <circle
                      cx="18" cy="18" r="15" fill="none"
                      stroke="currentColor"
                      strokeWidth="3"
                      strokeDasharray={`${(health.score / 100) * 94.2} 94.2`}
                      strokeLinecap="round"
                      className={colors.text}
                    />
                  </svg>
                  <span className={`absolute inset-0 flex items-center justify-center text-[10px] font-bold ${colors.text}`}>{health.score}</span>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-slate-200 truncate">{ownerName}</p>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${colors.light} ${colors.text} font-medium`}>{colors.label}</span>
                    {plano && <span className="text-[10px] text-slate-500">{PLANOS_INFO[plano.plano]?.nome}</span>}
                  </div>
                </div>
                <div className="flex gap-1.5 flex-shrink-0">
                  {Object.entries(health.factors).map(([key, f]) => (
                    <div key={key} className="text-center" title={`${key}: ${f.detalhe}`}>
                      <div className={`w-1.5 h-8 rounded-full ${f.pontos > 0 ? colors.bg : 'bg-slate-800'}`} style={{ opacity: f.pontos / f.max }} />
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="flex flex-col items-center gap-2 py-8 text-center">
          <Heart className="w-8 h-8 text-slate-700" />
          <p className="text-sm text-slate-500">Nenhuma empresa para análise.</p>
        </div>
      )}
    </PlatformSectionCard>
  );
}