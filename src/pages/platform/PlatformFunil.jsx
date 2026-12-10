import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import Secao from '@/components/platform/Secao';
import SemDados from '@/components/platform/SemDados';
import { dataCurta, haQuantoTempo } from '@/utils/formatoPlataforma';

export default function PlatformFunil() {
  const [etapa, setEtapa] = useState('todas');

  const { data, isLoading } = useQuery({
    queryKey: ['platform_funil'],
    queryFn: async () => (await base44.functions.invoke('platformFunil', {})).data,
    staleTime: 60000,
  });

  const pessoas = data?.pessoas || [];
  const filtradas = useMemo(
    () => (etapa === 'todas' ? pessoas : pessoas.filter((p) => p.etapa === etapa)),
    [pessoas, etapa]
  );

  if (isLoading) {
    return (
      <div className="flex h-96 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary/20 border-t-primary" />
      </div>
    );
  }

  const etapas = data?.etapas || [];

  return (
    <div className="mx-auto max-w-7xl p-4 sm:p-6">
      <header className="mb-6">
        <h1 className="text-xl font-semibold text-foreground sm:text-2xl">Funil do acesso antecipado</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Da inscrição à assinatura, com quem está parado em cada etapa.
        </p>
      </header>

      <Secao titulo="Quantas pessoas em cada etapa" className="mb-6">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                <th className="py-2 pr-4 font-medium">Etapa</th>
                <th className="py-2 pr-4 font-medium text-right">Chegaram</th>
                <th className="py-2 pr-4 font-medium text-right">Paradas aqui</th>
                <th className="py-2 font-medium text-right">Avanço</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {etapas.map((e) => {
                const inicial = etapas[0]?.total || 0;
                const avanco = inicial > 0 ? Math.round((e.total / inicial) * 100) : 0;
                return (
                  <tr key={e.key}>
                    <td className="py-2.5 pr-4 text-foreground">{e.label}</td>
                    <td className="py-2.5 pr-4 text-right tabular-nums text-foreground">{e.total}</td>
                    <td className="py-2.5 pr-4 text-right tabular-nums text-foreground">{e.paradas}</td>
                    <td className="py-2.5 text-right tabular-nums text-muted-foreground">{avanco}%</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {etapas.length === 0 && <SemDados texto="Nenhuma inscrição registrada." />}
      </Secao>

      <Secao
        titulo="Quem está parado e desde quando"
        descricao="A data mostra a última ação registrada da pessoa."
        acao={
          <label className="flex items-center gap-2 text-sm text-muted-foreground">
            Etapa
            <select
              value={etapa}
              onChange={(e) => setEtapa(e.target.value)}
              className="h-9 rounded-md border border-input bg-background px-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="todas">Todas</option>
              {etapas.map((e) => (
                <option key={e.key} value={e.key}>
                  {e.label}
                </option>
              ))}
            </select>
          </label>
        }
      >
        {filtradas.length === 0 ? (
          <SemDados texto="Ninguém parado nesta etapa." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th className="py-2 pr-4 font-medium">Pessoa</th>
                  <th className="py-2 pr-4 font-medium">Empresa</th>
                  <th className="py-2 pr-4 font-medium">Etapa</th>
                  <th className="py-2 pr-4 font-medium">Última ação</th>
                  <th className="py-2 font-medium">Inscrição</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtradas.map((p, indice) => (
                  <tr key={`${p.email}-${indice}`}>
                    <td className="py-2.5 pr-4">
                      <p className="text-foreground">{p.nome}</p>
                      <p className="text-xs text-muted-foreground">{p.email}</p>
                    </td>
                    <td className="py-2.5 pr-4 text-foreground">{p.empresa}</td>
                    <td className="py-2.5 pr-4 text-foreground">{p.etapa_label}</td>
                    <td className="py-2.5 pr-4 text-foreground">
                      {dataCurta(p.ultima_acao)}
                      <span className="ml-1 text-xs text-muted-foreground">({haQuantoTempo(p.ultima_acao)})</span>
                    </td>
                    <td className="py-2.5 text-muted-foreground">{dataCurta(p.desde)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Secao>
    </div>
  );
}