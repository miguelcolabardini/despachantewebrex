import { useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ShieldAlert } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import Secao from '@/components/platform/Secao';
import SemDados from '@/components/platform/SemDados';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { dataHora } from '@/utils/formatoPlataforma';

export default function PlatformSuporte() {
  const queryClient = useQueryClient();
  const [empresaId, setEmpresaId] = useState('');
  const [motivo, setMotivo] = useState('');
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [agora, setAgora] = useState(Date.now());

  useEffect(() => {
    const timer = setInterval(() => setAgora(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);

  const { data: empresasData } = useQuery({
    queryKey: ['platform_empresas_suporte'],
    queryFn: async () => (await base44.functions.invoke('platformEmpresas', {})).data,
    staleTime: 120000,
  });

  const { data: estado } = useQuery({
    queryKey: ['modo_suporte_atual'],
    queryFn: async () => (await base44.functions.invoke('modoSuporte', { acao: 'atual' })).data,
    refetchInterval: 60000,
  });

  const { data: historico = [] } = useQuery({
    queryKey: ['acessos_suporte'],
    queryFn: () => base44.entities.AcessoSuporte.list('-iniciado_em', 50),
  });

  const empresas = empresasData?.empresas || [];
  const ativos = (estado?.acessos || []).filter((a) => new Date(a.expira_em).getTime() > agora);

  const empresaPorId = useMemo(
    () => Object.fromEntries(empresas.map((e) => [e.empresa_id, e.nome_empresa])),
    [empresas]
  );

  const iniciar = async (e) => {
    e.preventDefault();
    setErro('');
    setEnviando(true);
    try {
      const res = await base44.functions.invoke('modoSuporte', {
        acao: 'iniciar',
        empresa_id: empresaId,
        empresa_nome: empresaPorId[empresaId] || '',
        motivo,
      });
      if (res.data?.error) throw new Error(res.data.error);
      setMotivo('');
      setEmpresaId('');
      queryClient.invalidateQueries({ queryKey: ['modo_suporte_atual'] });
      queryClient.invalidateQueries({ queryKey: ['acessos_suporte'] });
    } catch (e) {
      setErro(e?.response?.data?.error || e.message || 'Não foi possível ativar.');
    } finally {
      setEnviando(false);
    }
  };

  const encerrar = async (id) => {
    await base44.functions.invoke('modoSuporte', { acao: 'encerrar', id });
    queryClient.invalidateQueries({ queryKey: ['modo_suporte_atual'] });
    queryClient.invalidateQueries({ queryKey: ['acessos_suporte'] });
  };

  return (
    <div className="mx-auto max-w-5xl p-4 sm:p-6">
      <header className="mb-6">
        <h1 className="text-xl font-semibold text-foreground sm:text-2xl">Modo suporte</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Acesso de leitura por 30 minutos para investigar um chamado. Cada acesso fica registrado na auditoria com
          quem abriu, empresa, motivo e o que foi consultado.
        </p>
      </header>

      {ativos.length > 0 && (
        <div className="mb-6 space-y-3">
          {ativos.map((acesso) => {
            const restante = Math.max(0, Math.round((new Date(acesso.expira_em).getTime() - agora) / 60000));
            return (
              <div key={acesso.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/40 bg-primary/5 px-4 py-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-foreground">
                    {acesso.empresa_nome || empresaPorId[acesso.empresa_id] || 'Empresa'} — {restante} min restantes
                  </p>
                  <p className="text-xs text-muted-foreground">Motivo: {acesso.motivo}</p>
                </div>
                <div className="flex gap-2">
                  <Button variant="outline" asChild>
                    <a href={`/platform/empresas/${acesso.empresa_id}`}>Abrir empresa</a>
                  </Button>
                  <Button variant="destructive" onClick={() => encerrar(acesso.id)}>
                    Encerrar
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Secao titulo="Abrir acesso de suporte" className="mb-6">
        <form onSubmit={iniciar} className="space-y-3">
          <div>
            <Label>Empresa</Label>
            <select
              value={empresaId}
              onChange={(e) => setEmpresaId(e.target.value)}
              required
              className="mt-1 h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="">Selecione a empresa</option>
              {empresas.map((empresa) => (
                <option key={empresa.empresa_id} value={empresa.empresa_id}>
                  {empresa.nome_empresa}
                </option>
              ))}
            </select>
          </div>
          <div>
            <Label>Motivo do acesso</Label>
            <Textarea
              className="mt-1"
              rows={3}
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              placeholder="Ex.: cliente relatou que o processo 123 não aparece no portal"
              required
            />
            <p className="mt-1 text-xs text-muted-foreground">Mínimo de 10 caracteres.</p>
          </div>
          {erro && <p className="text-sm text-destructive">{erro}</p>}
          <Button type="submit" disabled={enviando}>
            <ShieldAlert className="h-4 w-4" />
            {enviando ? 'Ativando...' : 'Ativar por 30 minutos'}
          </Button>
        </form>
      </Secao>

      <Secao titulo="Acessos recentes" descricao="Histórico de sessões de suporte com o motivo informado.">
        {historico.length === 0 ? (
          <SemDados texto="Nenhum acesso de suporte registrado." />
        ) : (
          <ul className="divide-y divide-border">
            {historico.map((acesso) => (
              <li key={acesso.id} className="flex flex-wrap items-start justify-between gap-2 py-3 first:pt-0 last:pb-0">
                <div className="min-w-0">
                  <p className="text-sm text-foreground">
                    {acesso.empresa_nome || empresaPorId[acesso.empresa_id] || 'Empresa'}
                  </p>
                  <p className="text-xs text-muted-foreground">{acesso.motivo}</p>
                  <p className="text-xs text-muted-foreground">
                    {acesso.super_admin_email} · {acesso.consultas?.length || 0} consultas registradas
                  </p>
                </div>
                <div className="text-right">
                  <p className="whitespace-nowrap text-xs tabular-nums text-muted-foreground">
                    {dataHora(acesso.iniciado_em)}
                  </p>
                  <p className="text-xs text-muted-foreground">{acesso.ativo ? 'em andamento' : 'encerrado'}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Secao>
    </div>
  );
}