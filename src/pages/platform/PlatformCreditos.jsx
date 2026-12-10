import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import Metrica from '@/components/platform/Metrica';
import Secao from '@/components/platform/Secao';
import SemDados from '@/components/platform/SemDados';
import { dataHora } from '@/utils/formatoPlataforma';

export default function PlatformCreditos() {
  const { data, isLoading } = useQuery({
    queryKey: ['platform_operacao'],
    queryFn: async () => (await base44.functions.invoke('platformOperacao', {})).data,
    staleTime: 60000,
  });

  if (isLoading) {
    return (
      <div className="flex h-96 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary/20 border-t-primary" />
      </div>
    );
  }

  const consumo = data?.consumo || [];
  const totalMes = consumo.reduce((soma, linha) => soma + linha.creditos_mes, 0);
  const projecaoTotal = consumo.reduce((soma, linha) => soma + linha.projecao_mes, 0);
  const acimaDoLimite = consumo.filter((l) => l.limite_creditos > 0 && l.projecao_mes > l.limite_creditos);

  return (
    <div className="mx-auto max-w-7xl p-4 sm:p-6">
      <header className="mb-6">
        <h1 className="text-xl font-semibold text-foreground sm:text-2xl">Créditos e consumo</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Consumo de IA no mês por empresa, com projeção até o fim do mês.
        </p>
      </header>

      <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Metrica label="Créditos consumidos no mês" valor={totalMes} />
        <Metrica label="Projeção até o fim do mês" valor={projecaoTotal} nota={`${data?.dias_decorridos || 0} de ${data?.dias_no_mes || 0} dias`} />
        <Metrica
          label="Empresas que devem passar do limite"
          valor={acimaDoLimite.length}
          acao={{ label: 'Ver empresas', to: '/platform/empresas' }}
        />
      </div>

      <Secao
        titulo="Consumo por empresa"
        descricao="A projeção usa a média diária do mês corrente."
        acao={<span className="text-xs text-muted-foreground">Atualizado em {dataHora(data?.gerado_em)}</span>}
      >
        {consumo.length === 0 ? (
          <SemDados texto="Nenhuma execução de IA registrada neste mês." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th className="py-2 pr-4 font-medium">Empresa</th>
                  <th className="py-2 pr-4 font-medium">Plano</th>
                  <th className="py-2 pr-4 text-right font-medium">Créditos no mês</th>
                  <th className="py-2 pr-4 text-right font-medium">Limite</th>
                  <th className="py-2 text-right font-medium">Projeção</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {consumo.map((linha) => (
                  <tr key={linha.empresa_id}>
                    <td className="py-2.5 pr-4 text-foreground">{linha.nome_empresa}</td>
                    <td className="py-2.5 pr-4 text-foreground">{linha.plano}</td>
                    <td className="py-2.5 pr-4 text-right tabular-nums text-foreground">{linha.creditos_mes}</td>
                    <td className="py-2.5 pr-4 text-right tabular-nums text-muted-foreground">
                      {linha.limite_creditos || '—'}
                    </td>
                    <td
                      className={`py-2.5 text-right tabular-nums ${
                        linha.limite_creditos > 0 && linha.projecao_mes > linha.limite_creditos
                          ? 'text-destructive'
                          : 'text-foreground'
                      }`}
                    >
                      {linha.projecao_mes}
                    </td>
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