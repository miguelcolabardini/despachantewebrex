import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from 'recharts';
import { PLANOS_INFO } from '@/utils/platformData';

export default function PlanDistributionChart({ data, height = 220 }) {
  const chartData = Object.entries(data)
    .filter(([key]) => PLANOS_INFO[key])
    .map(([key, count]) => ({
      name: PLANOS_INFO[key].nome,
      value: count,
      color: PLANOS_INFO[key].hex,
    }));

  if (chartData.every(d => d.value === 0)) {
    return <div className="flex items-center justify-center text-sm text-slate-500" style={{ height }}>Sem dados</div>;
  }

  return (
    <div>
      <ResponsiveContainer width="100%" height={height}>
        <PieChart>
          <Pie data={chartData} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={50} outerRadius={80} paddingAngle={2}>
            {chartData.map((entry, i) => <Cell key={i} fill={entry.color} />)}
          </Pie>
          <Tooltip contentStyle={{ background: '#0f172a', border: '1px solid #1e293b', borderRadius: 8, fontSize: 12 }} />
        </PieChart>
      </ResponsiveContainer>
      <div className="flex items-center justify-center gap-4 mt-2 flex-wrap">
        {chartData.map((entry, i) => (
          <div key={i} className="flex items-center gap-1.5">
            <div className="w-2.5 h-2.5 rounded-full" style={{ background: entry.color }} />
            <span className="text-xs text-slate-400">{entry.name}: <span className="text-slate-200 font-medium">{entry.value}</span></span>
          </div>
        ))}
      </div>
    </div>
  );
}