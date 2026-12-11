import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import Metrica from '@/components/platform/Metrica';
import Secao from '@/components/platform/Secao';
import SemDados from '@/components/platform/SemDados';
import BarrasHorizontais from '@/components/platform/BarrasHorizontais';
import { brl } from '@/utils/formatoPlataforma';

const NOMES_PLANO = { start: 'Start', pro: 'Pro', premium: 'Premium' };

export default function PlatformPlanos() {
  const { data, isLoading } = useQuery({
    queryKey: ['platform_visao_geral'],
    queryFn: async () => (await base44.functions.invoke('platformVisaoGeral', {})).data,
    staleTime: 60000,
  });

  if (isLoading) {
    return (
      <div className="flex h-96 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary/20 border-t-primary" />
      </div>
    );
  }

  const precos = data?.precos || [];
  const porPlano = data?.por_plano || [];

  return (
    <div className="mx-auto max-w-7xl p-4 sm:p-6">
      <header className="mb-6">
        <h1 className="text-xl font-semibold text-foreground sm:text-2xl">Planos e assinaturas</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Valores e assinaturas lidos diretamente do Stripe.
        </p>
      </header>

      <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Metrica
          label="Receita recorrente mensal"
          valor={brl(data?.mrr || 0)}
          delta={(data?.mrr || 0) - (data?.mrr_anterior || 0)}
          deltaTexto={`${(data?.mrr || 0) - (data?.mrr_anterior || 0) > 0 ? '+' : ''}${brl(
            (data?.mrr || 0) - (data?.mrr_anterior || 0)
          )}`}
        />
        <Metrica label="Assinantes pagantes" valor={data?.assinantes || 0} />
        <Metrica label="Testes ativos" valor={data?.testes_ativos || 0} nota="sem base do mês anterior" />
        <Metrica label="Descontos concedidos" valor={brl(data?.descontos || 0)} />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Secao titulo="Empresas por plano" descricao={`${data?.total_empresas || 0} empresas na plataforma`}>
          {porPlano.every((p) => p.empresas === 0) ? (
            <SemDados texto="Nenhuma empresa cadastrada." />
          ) : (
            <BarrasHorizontais
              itens={porPlano.map((p) => ({ label: NOMES_PLANO[p.plano] || p.plano, valor: p.empresas }))}
              formatarValor={(v) => `${v} ${v === 1 ? 'empresa' : 'empresas'}`}
            />
          )}
        </Secao>

        <Secao titulo="Preços ativos no Stripe" descricao="Valores mensais configurados na conta.">
          {precos.length === 0 ? (
            <SemDados texto="Nenhum preço ativo encontrado no Stripe." />
          ) : (
            <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th className="py-2 pr-4 font-medium">Plano</th>
                  <th className="py-2 text-right font-medium">Mensalidade</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {precos.map((preco) => (
                  <tr key={`${preco.plano}-${preco.valor}`}>
                    <td className="py-2.5 pr-4 text-foreground">{NOMES_PLANO[preco.plano] || preco.plano}</td>
                    <td className="py-2.5 text-right tabular-nums text-foreground">{brl(preco.valor)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          )}
        </Secao>
      </div>
    </div>
  );
}