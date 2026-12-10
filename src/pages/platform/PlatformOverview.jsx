import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import Metrica from '@/components/platform/Metrica';
import Secao from '@/components/platform/Secao';
import SemDados from '@/components/platform/SemDados';
import BarrasHorizontais from '@/components/platform/BarrasHorizontais';
import { brl, dataHora } from '@/utils/formatoPlataforma';

const NOMES_PLANO = { start: 'Start', pro: 'Pro', premium: 'Premium' };

export default function PlatformOverview() {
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

  if (!data) {
    return (
      <div className="mx-auto max-w-7xl p-4 sm:p-6">
        <p className="text-sm text-muted-foreground">Não foi possível carregar os indicadores.</p>
      </div>
    );
  }

  const semBase = data.total_empresas < 10;
  const conversao = data.conversao || { numerador: 0, denominador: 0 };
  const conversaoTexto =
    conversao.denominador === 0
      ? '—'
      : semBase
        ? `${conversao.numerador} de ${conversao.denominador}`
        : `${Math.round((conversao.numerador / conversao.denominador) * 100)}%`;

  const deltaMrr = data.mrr - data.mrr_anterior;
  const deltaReceita = data.receita_mes - data.receita_anterior;

  return (
    <div className="mx-auto max-w-7xl p-4 sm:p-6">
      <header className="mb-6">
        <h1 className="text-xl font-semibold text-foreground sm:text-2xl">Visão geral</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Receita e assinaturas lidas do Stripe · atualizado em {dataHora(data.gerado_em)}
        </p>
      </header>

      {!data.stripe_ok && (
        <p className="mb-4 rounded-lg border border-warning/40 bg-warning/5 px-4 py-3 text-sm text-foreground">
          Não foi possível ler as assinaturas do Stripe agora. Os números de receita abaixo aparecem zerados até a
          próxima leitura.
        </p>
      )}

      <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Metrica
          label="Receita recorrente mensal"
          valor={brl(data.mrr)}
          delta={deltaMrr}
          deltaTexto={`${deltaMrr > 0 ? '+' : ''}${brl(deltaMrr)}`}
        />
        <Metrica
          label="Assinantes pagantes"
          valor={data.assinantes}
          delta={data.assinantes - data.assinantes_anterior}
          acao={{ label: 'Ver empresas ativas', to: '/platform/empresas?status=ativo' }}
        />
        <Metrica
          label="Testes ativos"
          valor={data.testes_ativos}
          nota="sem base do mês anterior"
          acao={{ label: 'Ver empresas em teste', to: '/platform/empresas?status=teste' }}
        />
        <Metrica
          label="Conversão de teste para pago"
          valor={conversaoTexto}
          nota={semBase ? 'contagem, porque há menos de 10 empresas' : 'testes encerrados nos últimos 30 dias'}
        />
        <Metrica label="Cancelamentos no mês" valor={data.cancelamentos_mes} />
        <Metrica
          label="Receita do mês"
          valor={brl(data.receita_mes)}
          delta={deltaReceita}
          deltaTexto={`${deltaReceita > 0 ? '+' : ''}${brl(deltaReceita)}`}
        />
        <Metrica
          label="Descontos concedidos"
          valor={brl(data.descontos)}
          nota="soma dos descontos ativos nas assinaturas"
        />
        <Metrica
          label="Empresas na plataforma"
          valor={data.total_empresas}
          acao={{ label: 'Ver todas', to: '/platform/empresas' }}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Secao
          titulo={
            data.insights?.length
              ? 'O que mudou e o que fazer'
              : 'Nenhuma mudança relevante no período'
          }
          descricao="Cada achado traz o número, o período e a ação correspondente."
        >
          {data.insights?.length ? (
            <ul className="divide-y divide-border">
              {data.insights.map((insight, indice) => (
                <li key={indice} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                  <div className="min-w-0">
                    <p className="text-sm text-foreground">{insight.texto}</p>
                    <p className="text-xs text-muted-foreground">{insight.periodo}</p>
                  </div>
                  {insight.acao && (
                    <Link
                      to={insight.acao.to}
                      className="rounded text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      {insight.acao.label}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <SemDados texto="Sem mudanças registradas nos últimos 30 dias." />
          )}
        </Secao>

        <Secao titulo="Distribuição por plano" descricao={`${data.total_empresas} empresas na plataforma`}>
          {data.total_empresas === 0 ? (
            <SemDados texto="Nenhuma empresa cadastrada." />
          ) : (
            <BarrasHorizontais
              itens={data.por_plano.map((p) => ({
                label: NOMES_PLANO[p.plano] || p.plano,
                valor: p.empresas,
              }))}
              formatarValor={(v) => `${v} ${v === 1 ? 'empresa' : 'empresas'}`}
            />
          )}
        </Secao>
      </div>
    </div>
  );
}