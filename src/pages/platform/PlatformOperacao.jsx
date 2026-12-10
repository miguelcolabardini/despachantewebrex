import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download, Send } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import Metrica from '@/components/platform/Metrica';
import Secao from '@/components/platform/Secao';
import SemDados from '@/components/platform/SemDados';
import { Button } from '@/components/ui/button';
import { dataHora } from '@/utils/formatoPlataforma';
import { baixarPlanilha } from '@/utils/exportarPlanilha';

export default function PlatformOperacao() {
  const [mensagem, setMensagem] = useState('');
  const [enviando, setEnviando] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['platform_operacao'],
    queryFn: async () => (await base44.functions.invoke('platformOperacao', {})).data,
    staleTime: 60000,
  });

  const { data: visao } = useQuery({
    queryKey: ['platform_visao_geral'],
    queryFn: async () => (await base44.functions.invoke('platformVisaoGeral', {})).data,
    staleTime: 120000,
  });

  const consumo = data?.consumo || [];
  const erros = data?.erros_24h || [];
  const emails = data?.emails || { enviados: 0, falhas: 0, registrado: false };

  const baixar = async () => {
    await baixarPlanilha('operacao-plataforma', [
      {
        nome: 'Consumo do mês',
        colunas: [
          { header: 'Empresa', key: 'empresa', width: 34 },
          { header: 'Plano', key: 'plano', width: 14 },
          { header: 'Créditos no mês', key: 'creditos', width: 18 },
          { header: 'Limite', key: 'limite', width: 14 },
          { header: 'Projeção do mês', key: 'projecao', width: 18 },
        ],
        linhas: consumo.map((c) => ({
          empresa: c.nome_empresa,
          plano: c.plano,
          creditos: c.creditos_mes,
          limite: c.limite_creditos || '—',
          projecao: c.projecao_mes,
        })),
      },
    ]);
  };

  const enviarRelatorio = async () => {
    setEnviando(true);
    setMensagem('');
    try {
      const res = await base44.functions.invoke('enviarRelatorioSemanal', {
        receita_mes: visao?.receita_mes || 0,
      });
      if (res.data?.error) throw new Error(res.data.error);
      setMensagem(`Relatório enviado para ${res.data.destino}.`);
    } catch (e) {
      setMensagem(e?.response?.data?.error || e.message || 'Não foi possível enviar.');
    } finally {
      setEnviando(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex h-96 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary/20 border-t-primary" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl p-4 sm:p-6">
      <header className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-foreground sm:text-2xl">Operação</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            E-mails, erros das últimas 24 horas e consumo de créditos do mês.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={baixar} disabled={consumo.length === 0}>
            <Download className="h-4 w-4" />
            Baixar planilha
          </Button>
          <Button onClick={enviarRelatorio} disabled={enviando}>
            <Send className="h-4 w-4" />
            {enviando ? 'Enviando...' : 'Enviar relatório semanal'}
          </Button>
        </div>
      </header>

      {mensagem && <p className="mb-4 text-sm text-muted-foreground">{mensagem}</p>}

      <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Metrica
          label="E-mails enviados"
          valor={emails.enviados}
          nota={emails.registrado ? 'registrados no log de auditoria' : 'a plataforma ainda não registra envios'}
        />
        <Metrica
          label="E-mails com falha"
          valor={emails.falhas}
          nota={emails.registrado ? 'registrados no log de auditoria' : 'a plataforma ainda não registra envios'}
        />
        <Metrica
          label="Erros de funções nas últimas 24 h"
          valor={data?.total_erros_24h || 0}
          acao={{ label: 'Ver no log de segurança', to: '/platform/seguranca?categoria=sistema' }}
        />
      </div>

      <Secao
        titulo="Consumo de créditos no mês"
        descricao={`Projeção calculada com ${data?.dias_decorridos || 0} de ${data?.dias_no_mes || 0} dias.`}
        className="mb-6"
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
                  <th className="py-2 text-right font-medium">Projeção do mês</th>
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

      <Secao titulo="Erros das últimas 24 horas" descricao="Falhas de integração e eventos de sistema.">
        {erros.length === 0 ? (
          <SemDados texto="Nenhum erro nas últimas 24 horas." />
        ) : (
          <ul className="divide-y divide-border">
            {erros.map((erro) => (
              <li key={erro.id} className="flex flex-wrap items-start justify-between gap-2 py-2.5 first:pt-0 last:pb-0">
                <div className="min-w-0">
                  <p className="text-sm text-foreground">{erro.descricao}</p>
                  <p className="text-xs text-muted-foreground">Origem: {erro.fonte}</p>
                </div>
                <span className="whitespace-nowrap text-xs tabular-nums text-muted-foreground">
                  {dataHora(erro.data_hora)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Secao>
    </div>
  );
}