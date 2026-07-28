import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { PLANOS_INFO, TIPOS_IA, safeFormat } from '@/utils/platformData';
import { Building2, Brain, FileText, Zap, Crown, Activity, TrendingUp, TrendingDown, Minus } from 'lucide-react';

export default function PlatformCompanyTracking({ planos, usuarios, usoIA, processos, consumoPorEmpresa }) {
  const { data: cobrancas = [] } = useQuery({
    queryKey: ['cobrancas_platform'],
    queryFn: () => base44.entities.Cobranca.list('-created_date', 500),
    refetchInterval: 30000,
  });
  const { data: documentos = [] } = useQuery({
    queryKey: ['documentos_platform'],
    queryFn: () => base44.entities.Documento.list('-created_date', 500),
    refetchInterval: 30000,
  });

  const companies = useMemo(() => {
    return planos.map(plano => {
      const eid = plano.empresa_id;
      const owner = usuarios.find(u => u.id === eid);
      const consumo = consumoPorEmpresa[eid] || { creditos: 0, total_execucoes: 0, cache_hits: 0, tipos: {} };
      const procsEmpresa = processos.filter(p => p.empresa_id === eid || p.created_by_id === eid);
      const procsAtivos = procsEmpresa.filter(p => !['finalizado', 'cancelado'].includes(p.status));
      const cobsEmpresa = cobrancas.filter(c => c.empresa_id === eid || c.created_by_id === eid);
      const cobsPagas = cobsEmpresa.filter(c => c.status === 'pago');
      const docsEmpresa = documentos.filter(d => d.empresa_id === eid || d.created_by_id === eid);
      const docsPend = docsEmpresa.filter(d => d.status === 'pendente' || !d.status);

      const limite = plano.creditos_ia_limite ?? 0;
      const pctLimite = limite > 0 ? Math.round((consumo.creditos / limite) * 100) : 0;

      // Tendência (7d vs 7d anteriores)
      const now = new Date();
      const c7 = new Date(now); c7.setDate(c7.getDate() - 7);
      const c14 = new Date(now); c14.setDate(c14.getDate() - 14);
      let recent = 0, prev = 0;
      usoIA.forEach(u => {
        if (u.empresa_id !== eid) return;
        const d = new Date(u.created_date || u.data);
        if (isNaN(d.getTime())) return;
        if (d >= c7) recent += u.creditos_estimados || 0;
        else if (d >= c14) prev += u.creditos_estimados || 0;
      });
      let trend = 'estavel';
      let trendVal = 0;
      if (prev === 0 && recent > 0) { trend = 'alta'; trendVal = 100; }
      else if (prev > 0) { trendVal = Math.round(((recent - prev) / prev) * 100); trend = trendVal > 5 ? 'alta' : trendVal < -5 ? 'baixa' : 'estavel'; }

      // Última atividade
      let lastDate = null;
      [...usoIA, ...processos].forEach(r => {
        if (r.empresa_id !== eid && r.created_by_id !== eid) return;
        const d = new Date(r.created_date || r.data);
        if (!isNaN(d.getTime()) && (!lastDate || d > lastDate)) lastDate = d;
      });
      const diasInativo = lastDate ? Math.floor((Date.now() - lastDate.getTime()) / 86400000) : 999;

      // Custo estimado da empresa (créditos × R$ 0,15 por crédito + processos × R$ 2)
      const custoCreditos = consumo.creditos * 0.15;
      const custoProcessos = procsEmpresa.length * 2;
      const custoTotal = custoCreditos + custoProcessos;

      // Receita da empresa
      const receita = PLANOS_INFO[plano.plano]?.precoMensal || 0;
      const margem = receita - custoTotal;

      return {
        eid,
        nome: owner?.full_name || owner?.email || eid.slice(0, 12),
        email: owner?.email || '—',
        plano: plano.plano,
        ativo: plano.ativo,
        processos: procsEmpresa.length,
        processosAtivos: procsAtivos.length,
        creditos: consumo.creditos,
        execucoesIA: consumo.total_execucoes,
        cacheHits: consumo.cache_hits,
        limite,
        pctLimite,
        cobrancas: cobsEmpresa.length,
        cobsPagas: cobsPagas.length,
        docs: docsEmpresa.length,
        docsPend: docsPend.length,
        trend,
        trendVal,
        diasInativo,
        custoTotal,
        receita,
        margem,
        lastDate,
      };
    }).sort((a, b) => b.creditos - a.creditos);
  }, [planos, usuarios, usoIA, processos, cobrancas, documentos, consumoPorEmpresa]);

  const totalCusto = companies.reduce((s, c) => s + c.custoTotal, 0);
  const totalReceita = companies.reduce((s, c) => s + c.receita, 0);
  const totalMargem = totalReceita - totalCusto;

  const trendIcon = (trend) => {
    if (trend === 'alta') return <TrendingUp className="w-3 h-3 text-emerald-400" />;
    if (trend === 'baixa') return <TrendingDown className="w-3 h-3 text-red-400" />;
    return <Minus className="w-3 h-3 text-slate-500" />;
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
      <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-cyan-500/10 flex items-center justify-center">
            <Activity className="w-4 h-4 text-cyan-400" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white">Acompanhamento Completo por Empresa</h3>
            <p className="text-xs text-slate-500">{companies.length} empresas · Atualizado em tempo real</p>
          </div>
        </div>
        <div className="flex items-center gap-4 text-xs">
          <div className="text-right">
            <p className="text-slate-500">Custo operacional</p>
            <p className="font-bold text-orange-400">R$ {totalCusto.toFixed(2)}</p>
          </div>
          <div className="text-right">
            <p className="text-slate-500">Receita</p>
            <p className="font-bold text-emerald-400">R$ {totalReceita.toLocaleString('pt-BR')}</p>
          </div>
          <div className="text-right">
            <p className="text-slate-500">Margem</p>
            <p className={`font-bold ${totalMargem >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>R$ {totalMargem.toFixed(2)}</p>
          </div>
        </div>
      </div>

      <div className="overflow-x-auto scrollbar-thin">
        <table className="w-full text-sm">
          <thead className="bg-slate-800/50">
            <tr className="text-left text-xs text-slate-400 uppercase tracking-wide">
              <th className="px-4 py-3 font-medium">Empresa</th>
              <th className="px-3 py-3 font-medium text-center">Plano</th>
              <th className="px-3 py-3 font-medium text-center">Processos</th>
              <th className="px-3 py-3 font-medium text-center">IA</th>
              <th className="px-3 py-3 font-medium text-center">Créditos</th>
              <th className="px-3 py-3 font-medium text-center">Limite</th>
              <th className="px-3 py-3 font-medium text-center">Cobranças</th>
              <th className="px-3 py-3 font-medium text-center">Docs</th>
              <th className="px-3 py-3 font-medium text-center">Tendência</th>
              <th className="px-3 py-3 font-medium text-center">Inatividade</th>
              <th className="px-3 py-3 font-medium text-right">Custo</th>
              <th className="px-3 py-3 font-medium text-right">Margem</th>
              <th className="px-3 py-3 font-medium text-right">Última ativ.</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {companies.map(c => {
              const info = PLANOS_INFO[c.plano];
              return (
                <tr key={c.eid} className="hover:bg-slate-800/30 transition-colors">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-lg bg-slate-800 flex items-center justify-center flex-shrink-0">
                        <Building2 className="w-3.5 h-3.5 text-slate-400" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-medium text-slate-200 truncate max-w-32">{c.nome}</p>
                        <p className="text-[10px] text-slate-500 truncate max-w-32">{c.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-3 text-center">
                    <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${info?.bg} ${info?.cor}`}>{info?.nome}</span>
                  </td>
                  <td className="px-3 py-3 text-center">
                    <span className="text-slate-200 font-medium">{c.processos}</span>
                    <span className="text-[10px] text-slate-500 block">{c.processosAtivos} ativos</span>
                  </td>
                  <td className="px-3 py-3 text-center">
                    <span className="text-slate-200 font-medium">{c.execucoesIA}</span>
                    {c.cacheHits > 0 && <span className="text-[10px] text-cyan-400 block">{c.cacheHits} cache</span>}
                  </td>
                  <td className="px-3 py-3 text-center">
                    <span className="font-bold text-orange-400">{c.creditos}</span>
                  </td>
                  <td className="px-3 py-3 text-center">
                    {c.limite > 0 ? (
                      <div className="flex flex-col items-center gap-1">
                        <span className={`text-xs font-medium ${c.pctLimite >= 100 ? 'text-red-400' : c.pctLimite >= 80 ? 'text-orange-400' : 'text-slate-300'}`}>{c.pctLimite}%</span>
                        <div className="w-16 h-1.5 bg-slate-800 rounded-full overflow-hidden">
                          <div className={`h-full rounded-full ${c.pctLimite >= 100 ? 'bg-red-500' : c.pctLimite >= 80 ? 'bg-orange-500' : 'bg-emerald-500'}`} style={{ width: `${Math.min(c.pctLimite, 100)}%` }} />
                        </div>
                      </div>
                    ) : <span className="text-slate-600 text-xs">—</span>}
                  </td>
                  <td className="px-3 py-3 text-center">
                    <span className="text-slate-200">{c.cobsPagas}/{c.cobrancas}</span>
                  </td>
                  <td className="px-3 py-3 text-center">
                    <span className="text-slate-200">{c.docs}</span>
                    {c.docsPend > 0 && <span className="text-[10px] text-amber-400 block">{c.docsPend} pend</span>}
                  </td>
                  <td className="px-3 py-3 text-center">
                    <div className="flex items-center justify-center gap-1">
                      {trendIcon(c.trend)}
                      {c.trendVal !== 0 && <span className={`text-[10px] ${c.trend === 'alta' ? 'text-emerald-400' : 'text-red-400'}`}>{c.trendVal > 0 ? '+' : ''}{c.trendVal}%</span>}
                    </div>
                  </td>
                  <td className="px-3 py-3 text-center">
                    <span className={`text-xs ${c.diasInativo > 14 ? 'text-red-400 font-medium' : c.diasInativo > 7 ? 'text-amber-400' : 'text-slate-300'}`}>
                      {c.diasInativo === 999 ? '—' : `${c.diasInativo}d`}
                    </span>
                  </td>
                  <td className="px-3 py-3 text-right">
                    <span className="text-xs text-orange-400 font-medium">R$ {c.custoTotal.toFixed(2)}</span>
                  </td>
                  <td className="px-3 py-3 text-right">
                    <span className={`text-xs font-bold ${c.margem >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>R$ {c.margem.toFixed(2)}</span>
                  </td>
                  <td className="px-3 py-3 text-right">
                    <span className="text-[10px] text-slate-500 whitespace-nowrap">{c.lastDate ? safeFormat(c.lastDate, 'dd/MM HH:mm') : '—'}</span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}