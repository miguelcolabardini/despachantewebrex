import { useEffect, useMemo, useRef, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ShieldAlert } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import Metrica from '@/components/platform/Metrica';
import Secao from '@/components/platform/Secao';
import SemDados from '@/components/platform/SemDados';
import StatusEmpresa from '@/components/platform/StatusEmpresa';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { dataCurta, dataHora, haQuantoTempo } from '@/utils/formatoPlataforma';

const NOMES_PLANO = { start: 'Start', pro: 'Pro', premium: 'Premium' };

export default function PlatformEmpresaDetalhe() {
  const { empresaId } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const consultaRegistrada = useRef(false);

  const [motivo, setMotivo] = useState('');
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);

  const { data: lista, isLoading } = useQuery({
    queryKey: ['platform_empresa_detalhe', empresaId],
    queryFn: async () => (await base44.functions.invoke('platformEmpresas', { busca: empresaId })).data,
    staleTime: 30000,
  });

  const { data: estadoSuporte } = useQuery({
    queryKey: ['modo_suporte_atual'],
    queryFn: async () => (await base44.functions.invoke('modoSuporte', { acao: 'atual' })).data,
    refetchInterval: 60000,
  });

  const { data: operacao } = useQuery({
    queryKey: ['platform_operacao'],
    queryFn: async () => (await base44.functions.invoke('platformOperacao', {})).data,
    staleTime: 60000,
  });

  const empresa = useMemo(
    () => (lista?.empresas || []).find((e) => e.empresa_id === empresaId),
    [lista, empresaId]
  );

  const acessoAtivo = useMemo(
    () =>
      (estadoSuporte?.acessos || []).find(
        (a) => a.empresa_id === empresaId && new Date(a.expira_em).getTime() > Date.now()
      ),
    [estadoSuporte, empresaId]
  );

  const { data: eventos } = useQuery({
    queryKey: ['platform_empresa_eventos', empresaId],
    queryFn: async () => {
      const res = await base44.functions.invoke('platformSeguranca', { empresa_id: empresaId });
      return res.data;
    },
    enabled: Boolean(acessoAtivo),
    staleTime: 30000,
  });

  useEffect(() => {
    if (!acessoAtivo || consultaRegistrada.current) return;
    consultaRegistrada.current = true;
    base44.functions.invoke('modoSuporte', {
      acao: 'registrar_consulta',
      id: acessoAtivo.id,
      recurso: `detalhe da empresa ${empresaId}`,
    });
  }, [acessoAtivo, empresaId]);

  const ativarSuporte = async (e) => {
    e.preventDefault();
    setErro('');
    setEnviando(true);
    try {
      const res = await base44.functions.invoke('modoSuporte', {
        acao: 'iniciar',
        empresa_id: empresaId,
        empresa_nome: empresa?.nome_empresa || '',
        motivo,
      });
      if (res.data?.error) throw new Error(res.data.error);
      consultaRegistrada.current = false;
      queryClient.invalidateQueries({ queryKey: ['modo_suporte_atual'] });
    } catch (e) {
      setErro(e?.response?.data?.error || e.message || 'Não foi possível ativar.');
    } finally {
      setEnviando(false);
    }
  };

  const consumo = useMemo(
    () => (operacao?.consumo || []).find((c) => c.empresa_id === empresaId),
    [operacao, empresaId]
  );

  if (isLoading) {
    return (
      <div className="flex h-96 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary/20 border-t-primary" />
      </div>
    );
  }

  if (!empresa) {
    return (
      <div className="mx-auto max-w-5xl p-4 sm:p-6">
        <Button variant="ghost" onClick={() => navigate('/platform/empresas')} className="mb-4">
          <ArrowLeft className="h-4 w-4" />
          Voltar para Empresas
        </Button>
        <p className="text-sm text-muted-foreground">Empresa não encontrada.</p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl p-4 sm:p-6">
      <Button variant="ghost" onClick={() => navigate('/platform/empresas')} className="mb-4">
        <ArrowLeft className="h-4 w-4" />
        Voltar para Empresas
      </Button>

      <header className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-foreground sm:text-2xl">{empresa.nome_empresa}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {empresa.email_dono} · {NOMES_PLANO[empresa.plano] || empresa.plano} · desde {dataCurta(empresa.criada_em)}
          </p>
        </div>
        <StatusEmpresa status={empresa.status} />
      </header>

      <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Metrica label="Usuários" valor={empresa.usuarios} />
        <Metrica label="Processos no mês" valor={empresa.processos_mes} />
        <Metrica label="Créditos no mês" valor={empresa.creditos_mes} />
        <Metrica label="Último acesso" valor={haQuantoTempo(empresa.ultimo_acesso)} nota={dataCurta(empresa.ultimo_acesso)} />
      </div>

      <Secao titulo="Resumo operacional" className="mb-6">
        <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <dt className="text-sm text-muted-foreground">Limite de créditos</dt>
            <dd className="text-sm text-foreground">{empresa.limite_creditos || 'sem limite'}</dd>
          </div>
          <div>
            <dt className="text-sm text-muted-foreground">Projeção de créditos no mês</dt>
            <dd className="text-sm text-foreground">{consumo?.projecao_mes ?? 'sem execuções no mês'}</dd>
          </div>
          <div>
            <dt className="text-sm text-muted-foreground">Teste termina em</dt>
            <dd className="text-sm text-foreground">{empresa.trial_termina_em ? dataCurta(empresa.trial_termina_em) : 'não está em teste'}</dd>
          </div>
          <div>
            <dt className="text-sm text-muted-foreground">Identificador da empresa</dt>
            <dd className="break-all font-mono text-xs text-muted-foreground">{empresa.empresa_id}</dd>
          </div>
        </dl>
      </Secao>

      {acessoAtivo ? (
        <Secao
          titulo="Detalhes do modo suporte"
          descricao={`Sessão aberta até ${dataHora(acessoAtivo.expira_em)} · motivo: ${acessoAtivo.motivo}`}
        >
          {!eventos ? (
            <SemDados texto="Carregando eventos da empresa." />
          ) : eventos.eventos?.length === 0 ? (
            <SemDados texto="Nenhum evento registrado para esta empresa." />
          ) : (
            <ul className="divide-y divide-border">
              {eventos.eventos.slice(0, 40).map((evento) => (
                <li key={evento.id} className="flex flex-wrap items-start justify-between gap-2 py-2.5 first:pt-0 last:pb-0">
                  <p className="min-w-0 text-sm text-foreground">{evento.descricao}</p>
                  <span className="whitespace-nowrap text-xs tabular-nums text-muted-foreground">
                    {dataHora(evento.data_hora)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Secao>
      ) : (
        <Secao
          titulo="Detalhes protegidos"
          descricao="Para investigar um chamado, abra o modo suporte com o motivo. O acesso dura 30 minutos e fica registrado na auditoria."
        >
          <form onSubmit={ativarSuporte} className="max-w-xl space-y-3">
            <div>
              <Label>Motivo do acesso</Label>
              <Textarea
                className="mt-1"
                rows={3}
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
                placeholder="Ex.: cliente relatou erro ao anexar documento no processo"
                required
              />
              <p className="mt-1 text-xs text-muted-foreground">Mínimo de 10 caracteres.</p>
            </div>
            {erro && <p className="text-sm text-destructive">{erro}</p>}
            <Button type="submit" disabled={enviando}>
              <ShieldAlert className="h-4 w-4" />
              {enviando ? 'Ativando...' : 'Abrir modo suporte'}
            </Button>
          </form>
        </Secao>
      )}
    </div>
  );
}