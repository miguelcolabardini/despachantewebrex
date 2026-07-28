import { useMemo } from 'react';
import { Download, Calendar, DollarSign, TrendingUp } from 'lucide-react';
import { buildWeeklyReport, CUSTO_ESTIMADO_POR_CREDITO_BRL, safeFormat, TIPOS_IA } from '@/utils/platformData';
import PlatformSectionCard from '@/components/platform/PlatformSectionCard';
import PlatformKpiCard from '@/components/platform/PlatformKpiCard';

function exportCSV(weeks) {
  const headers = [
    'Semana Início',
    'Semana Fim',
    'Execuções',
    'Créditos',
    '% Cache',
    'Custo Estimado (R$)',
    ...Object.values(TIPOS_IA).map(t => t.label),
  ];
  const rows = weeks.map(w => [
    w.semana_inicio,
    w.semana_fim,
    w.total_execucoes,
    w.total_creditos,
    `${w.taxa_cache}%`,
    w.custo_estimado_brl.toFixed(2).replace('.', ','),
    ...Object.keys(TIPOS_IA).map(k => w.creditos_por_tipo[k] || 0),
  ]);
  const csv = [headers, ...rows]
    .map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(';'))
    .join('\n');
  const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `relatorio-semanal-beta-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export default function WeeklyBetaReport({ usoIA, empresaId }) {
  const weeklyData = useMemo(() => buildWeeklyReport(usoIA, empresaId, 8), [usoIA, empresaId]);

  const custoMedioSemanal = useMemo(() => {
    const comDados = weeklyData.filter(w => w.total_execucoes > 0);
    if (comDados.length === 0) return 0;
    return comDados.reduce((s, w) => s + w.custo_estimado_brl, 0) / comDados.length;
  }, [weeklyData]);

  const projecaoMensal = custoMedioSemanal * 4.33;

  return (
    <PlatformSectionCard
      icon={Calendar}
      title="Relatório Semanal de Uso"
      subtitle="Consumo e custo estimado por semana"
      actions={
        <button
          onClick={() => exportCSV(weeklyData)}
          className="flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors"
        >
          <Download className="w-3.5 h-3.5" /> Exportar CSV
        </button>
      }
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 mb-5">
        <PlatformKpiCard
          icon={DollarSign}
          label="Custo médio semanal estimado"
          value={`R$ ${custoMedioSemanal.toFixed(2)}`}
          sub={`${weeklyData.filter(w => w.total_execucoes > 0).length} semanas com uso`}
          color="bg-emerald-500/10 text-emerald-400"
        />
        <PlatformKpiCard
          icon={TrendingUp}
          label="Projeção de custo mensal"
          value={`R$ ${projecaoMensal.toFixed(2)}`}
          sub={`Base: R$ ${CUSTO_ESTIMADO_POR_CREDITO_BRL.toFixed(2)}/crédito`}
          color="bg-orange-500/10 text-orange-400"
        />
      </div>

      {weeklyData.some(w => w.total_execucoes > 0) ? (
        <div className="overflow-x-auto scrollbar-thin">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-slate-500 border-b border-slate-800">
                <th className="py-2.5 pr-4 font-medium">Semana</th>
                <th className="py-2.5 px-4 font-medium text-right">Execuções</th>
                <th className="py-2.5 px-4 font-medium text-right">Créditos</th>
                <th className="py-2.5 px-4 font-medium text-right">% Cache</th>
                <th className="py-2.5 pl-4 font-medium text-right">Custo Estimado</th>
              </tr>
            </thead>
            <tbody>
              {[...weeklyData].reverse().map((w, i) => (
                <tr key={i} className="border-b border-slate-800/50 hover:bg-slate-800/30">
                  <td className="py-2.5 pr-4 text-slate-300 whitespace-nowrap">
                    {safeFormat(w.semana_inicio, 'dd/MM')} – {safeFormat(w.semana_fim, 'dd/MM')}
                  </td>
                  <td className="py-2.5 px-4 text-right text-slate-200">{w.total_execucoes}</td>
                  <td className="py-2.5 px-4 text-right text-orange-400 font-medium">{w.total_creditos}</td>
                  <td className="py-2.5 px-4 text-right text-slate-400">{w.taxa_cache}%</td>
                  <td className="py-2.5 pl-4 text-right text-emerald-400 font-medium">R$ {w.custo_estimado_brl.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="text-sm text-slate-500 text-center py-8">Nenhum dado de uso de IA para esta empresa.</p>
      )}
    </PlatformSectionCard>
  );
}