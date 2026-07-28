import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, Cell } from 'recharts';
import { Zap, ChevronRight, Crown } from 'lucide-react';
import { PLANOS_INFO, TIPOS_IA, safeFormat } from '@/utils/platformData';
import PlatformSectionCard from '@/components/platform/PlatformSectionCard';

const STATUS_LABELS = {
  aguardando_docs: 'Aguardando docs',
  em_andamento: 'Em andamento',
  aguardando_taxas: 'Aguardando taxas',
  finalizado: 'Finalizado',
  cancelado: 'Cancelado',
};

export default function ConsumoDespachanteChart({ usoIA, planos, usuarios, consumoPorEmpresa }) {
  const navigate = useNavigate();
  const [selectedEmpresa, setSelectedEmpresa] = useState(null);

  // Constrói dados do gráfico empilhado: 1 barra por despachante, segmentos por tipo de IA
  const chartData = useMemo(() => {
    return Object.entries(consumoPorEmpresa)
      .map(([empresaId, consumo]) => {
        const owner = usuarios.find(u => u.id === empresaId);
        const plano = planos.find(p => p.empresa_id === empresaId);
        const nome = owner?.full_name || owner?.email || empresaId.slice(0, 8);
        const limite = plano?.creditos_ia_limite ?? 0;

        const entry = {
          empresaId,
          name: nome.length > 16 ? nome.slice(0, 15) + '…' : nome,
          fullName: nome,
          total: consumo.creditos,
          limite,
          pct: limite > 0 ? Math.round((consumo.creditos / limite) * 100) : 0,
          plano: plano?.plano || '—',
        };

        // Segmenta por tipo de IA
        Object.entries(consumo.tipos || {}).forEach(([tipo, count]) => {
          entry[tipo] = count;
        });

        return entry;
      })
      .sort((a, b) => b.total - a.total);
  }, [consumoPorEmpresa, usuarios, planos]);

  // Detalhes do despachante selecionado
  const selectedDetail = useMemo(() => {
    if (!selectedEmpresa) return null;
    const consumo = consumoPorEmpresa[selectedEmpresa];
    if (!consumo) return null;
    const owner = usuarios.find(u => u.id === selectedEmpresa);
    const plano = planos.find(p => p.empresa_id === selectedEmpresa);
    const execucoesEmpresa = usoIA.filter(u => u.empresa_id === selectedEmpresa);
    const ultima = execucoesEmpresa
      .map(u => u.created_date || u.data)
      .filter(Boolean)
      .sort((a, b) => new Date(b) - new Date(a))[0];

    const porTipo = Object.entries(consumo.tipos || {})
      .map(([tipo, count]) => {
        const creditosTipo = execucoesEmpresa
          .filter(u => u.tipo === tipo)
          .reduce((s, u) => s + (u.creditos_estimados || 0), 0);
        return { tipo, count, creditos: creditosTipo };
      })
      .sort((a, b) => b.creditos - a.creditos);

    return {
      owner,
      plano,
      consumo,
      ultima,
      porTipo,
      totalExecucoes: execucoesEmpresa.length,
    };
  }, [selectedEmpresa, consumoPorEmpresa, usuarios, planos, usoIA]);

  // Tooltip customizado
  const CustomTooltip = ({ active, payload }) => {
    if (!active || !payload?.length) return null;
    const data = payload[0]?.payload;
    if (!data) return null;
    return (
      <div className="bg-slate-950 border border-slate-700 rounded-lg p-3 shadow-xl min-w-[200px]">
        <p className="text-sm font-bold text-white mb-1">{data.fullName}</p>
        <div className="flex items-center gap-2 mb-2">
          <span className="text-xs px-1.5 py-0.5 rounded" style={{ background: PLANOS_INFO[data.plano]?.hex ? PLANOS_INFO[data.plano].hex + '22' : '#64748b22', color: PLANOS_INFO[data.plano]?.hex || '#64748b' }}>
            {PLANOS_INFO[data.plano]?.nome || data.plano}
          </span>
          <span className="text-xs text-slate-500">{data.total} créditos</span>
        </div>
        <div className="space-y-1">
          {payload.map((seg, i) => {
            if (!seg.value || seg.value === 0) return null;
            const info = TIPOS_IA[seg.dataKey];
            return (
              <div key={i} className="flex items-center gap-2 text-xs">
                <span className="w-2.5 h-2.5 rounded-sm" style={{ background: seg.color }} />
                <span className="text-slate-400">{info?.label || seg.dataKey}</span>
                <span className="text-slate-200 font-medium ml-auto">{seg.value}x</span>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  if (chartData.length === 0) {
    return (
      <PlatformSectionCard icon={Zap} title="Consumo Detalhado por Despachante" subtitle="Análise individual de créditos gastos por empresa">
        <div className="py-12 text-center text-slate-500">
          <Zap className="w-10 h-10 mx-auto mb-3 opacity-30" />
          <p className="text-sm">Nenhum consumo de créditos registrado ainda.</p>
        </div>
      </PlatformSectionCard>
    );
  }

  return (
    <PlatformSectionCard
      icon={Zap}
      title="Consumo Detalhado por Despachante"
      subtitle="Análise individual de créditos gastos por empresa · clique para detalhar"
    >
      {/* Gráfico de barras empilhadas */}
      <div className="mb-4">
        <ResponsiveContainer width="100%" height={Math.max(300, chartData.length * 55)}>
          <BarChart data={chartData} layout="vertical" margin={{ left: 10, right: 20, top: 5, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" horizontal={false} />
            <XAxis type="number" stroke="#64748b" fontSize={11} />
            <YAxis type="category" dataKey="name" stroke="#94a3b8" fontSize={11} width={110} />
            <Tooltip content={<CustomTooltip />} cursor={{ fill: '#ffffff08' }} />
            <Legend wrapperStyle={{ fontSize: 11, paddingTop: 8 }} formatter={(v) => TIPOS_IA[v]?.label || v} />
            {Object.entries(TIPOS_IA).map(([key, info]) => (
              <Bar key={key} dataKey={key} stackId="a" fill={info.cor} radius={[0, 2, 2, 0]} />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Barra de limite visual */}
      <div className="mb-4 overflow-x-auto">
        <div className="min-w-[600px]">
          <p className="text-xs font-semibold text-slate-400 uppercase mb-2">Progresso de limite por despachante</p>
          <div className="space-y-2">
            {chartData.map(emp => (
              <div
                key={emp.empresaId}
                className="flex items-center gap-3 cursor-pointer p-2 rounded-lg hover:bg-slate-800/40 transition-colors"
                onClick={() => setSelectedEmpresa(emp.empresaId)}
              >
                <span className="w-28 text-xs text-slate-300 truncate flex-shrink-0">{emp.fullName}</span>
                <div className="flex-1 h-5 bg-slate-800 rounded-full overflow-hidden relative">
                  <div
                    className={`h-full rounded-full transition-all ${
                      emp.pct >= 100 ? 'bg-red-500' : emp.pct >= 80 ? 'bg-orange-500' : emp.pct > 0 ? 'bg-emerald-500' : 'bg-slate-700'
                    }`}
                    style={{ width: `${Math.min(emp.pct || (emp.total > 0 ? 5 : 0), 100)}%` }}
                  />
                  {emp.limite === 0 && emp.total > 0 && (
                    <span className="absolute inset-0 flex items-center justify-end pr-2 text-[10px] text-slate-400">sem limite</span>
                  )}
                </div>
                <span className={`text-xs font-bold w-20 text-right ${
                  emp.pct >= 100 ? 'text-red-400' : emp.pct >= 80 ? 'text-orange-400' : 'text-slate-300'
                }`}>
                  {emp.total}/{emp.limite > 0 ? emp.limite : '∞'}
                </span>
                <span className={`text-xs w-12 text-right font-medium ${
                  emp.pct >= 100 ? 'text-red-400' : emp.pct >= 80 ? 'text-orange-400' : 'text-slate-500'
                }`}>
                  {emp.limite > 0 ? `${emp.pct}%` : '—'}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Painel de detalhe ao selecionar */}
      {selectedDetail && (
        <div className="mt-4 p-4 rounded-xl bg-slate-800/30 border border-slate-700/50 animate-fade-in">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-500 flex items-center justify-center">
                <Crown className="w-5 h-5 text-white" />
              </div>
              <div>
                <p className="text-sm font-bold text-white">{selectedDetail.owner?.full_name || selectedEmpresa.slice(0, 8)}</p>
                <p className="text-xs text-slate-500">{selectedDetail.owner?.email || '—'}</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-xs px-2 py-1 rounded-full" style={{
                background: PLANOS_INFO[selectedDetail.plano?.plano]?.hex ? PLANOS_INFO[selectedDetail.plano.plano].hex + '22' : '#64748b22',
                color: PLANOS_INFO[selectedDetail.plano?.plano]?.hex || '#64748b',
              }}>
                {PLANOS_INFO[selectedDetail.plano?.plano]?.nome || '—'}
              </span>
              <button
                onClick={() => navigate(`/platform/empresas/${selectedEmpresa}`)}
                className="flex items-center gap-1 text-xs text-indigo-400 hover:text-indigo-300 font-medium"
              >
                Ver empresa <ChevronRight className="w-3 h-3" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
            <div className="rounded-lg bg-slate-900/50 p-3">
              <p className="text-xs text-slate-500">Créditos consumidos</p>
              <p className="text-lg font-bold text-orange-400">{selectedDetail.consumo.creditos}</p>
            </div>
            <div className="rounded-lg bg-slate-900/50 p-3">
              <p className="text-xs text-slate-500">Execuções</p>
              <p className="text-lg font-bold text-blue-400">{selectedDetail.totalExecucoes}</p>
            </div>
            <div className="rounded-lg bg-slate-900/50 p-3">
              <p className="text-xs text-slate-500">Cache hits</p>
              <p className="text-lg font-bold text-emerald-400">{selectedDetail.consumo.cache_hits}</p>
            </div>
            <div className="rounded-lg bg-slate-900/50 p-3">
              <p className="text-xs text-slate-500">Última atividade</p>
              <p className="text-sm font-medium text-slate-300">{safeFormat(selectedDetail.ultima, 'dd/MM HH:mm')}</p>
            </div>
          </div>

          {/* Breakdown por tipo de IA */}
          <div>
            <p className="text-xs font-semibold text-slate-400 uppercase mb-2">Consumo por tipo de IA</p>
            <div className="space-y-2">
              {selectedDetail.porTipo.map(({ tipo, count, creditos }) => {
                const info = TIPOS_IA[tipo] || { label: tipo, cor: '#64748b' };
                const maxCreditos = Math.max(...selectedDetail.porTipo.map(t => t.creditos), 1);
                const largura = Math.round((creditos / maxCreditos) * 100);
                return (
                  <div key={tipo} className="flex items-center gap-3">
                    <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: info.cor }} />
                    <span className="text-xs text-slate-300 w-32 flex-shrink-0">{info.label}</span>
                    <div className="flex-1 h-4 bg-slate-800 rounded-full overflow-hidden">
                      <div className="h-full rounded-full transition-all" style={{ width: `${largura}%`, background: info.cor }} />
                    </div>
                    <span className="text-xs text-slate-400 w-12 text-right">{count}x</span>
                    <span className="text-xs font-bold text-orange-400 w-16 text-right">{creditos} cr</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </PlatformSectionCard>
  );
}