import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Plus } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import SemDados from '@/components/platform/SemDados';
import Secao from '@/components/platform/Secao';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { dataCurta, dataHora } from '@/utils/formatoPlataforma';

const TIPOS = {
  acesso: 'Acesso',
  correcao: 'Correção',
  exclusao: 'Exclusão',
  portabilidade: 'Portabilidade',
};

const STATUS = {
  recebida: 'Recebida',
  em_analise: 'Em análise',
  concluida: 'Concluída',
  recusada: 'Recusada',
};

const CORES_STATUS = {
  recebida: 'text-muted-foreground border-border',
  em_analise: 'text-warning border-warning/40',
  concluida: 'text-success border-success/40',
  recusada: 'text-destructive border-destructive/40',
};

const diasRestantes = (prazo) => {
  if (!prazo) return null;
  const alvo = new Date(`${prazo}T23:59:59`);
  if (isNaN(alvo.getTime())) return null;
  return Math.ceil((alvo.getTime() - Date.now()) / 86400000);
};

export default function PlatformLGPD() {
  const queryClient = useQueryClient();
  const [dialogoSolicitacao, setDialogoSolicitacao] = useState(false);
  const [dialogoIncidente, setDialogoIncidente] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState('');

  const [form, setForm] = useState({
    tipo: 'acesso',
    titular_nome: '',
    titular_email: '',
    empresa_nome: '',
    descricao: '',
  });

  const [incidente, setIncidente] = useState({
    data_ocorrencia: new Date().toISOString().slice(0, 10),
    descricao: '',
    dados_afetados: '',
    medidas: '',
  });

  const { data: solicitacoes = [], isLoading } = useQuery({
    queryKey: ['lgpd_solicitacoes'],
    queryFn: () => base44.entities.SolicitacaoLGPD.list('-data_solicitacao', 200),
  });

  const { data: incidentes = [] } = useQuery({
    queryKey: ['lgpd_incidentes'],
    queryFn: () => base44.entities.IncidenteLGPD.list('-data_ocorrencia', 100),
  });

  const emRisco = useMemo(
    () =>
      (solicitacoes || []).filter((s) => {
        if (['concluida', 'recusada'].includes(s.status)) return false;
        const dias = diasRestantes(s.prazo);
        return dias !== null && dias <= 3;
      }),
    [solicitacoes]
  );

  const criarSolicitacao = async (e) => {
    e.preventDefault();
    setErro('');
    setEnviando(true);
    try {
      const res = await base44.functions.invoke('gerenciarLGPD', { acao: 'criar_solicitacao', ...form });
      if (res.data?.error) throw new Error(res.data.error);
      setDialogoSolicitacao(false);
      setForm({ tipo: 'acesso', titular_nome: '', titular_email: '', empresa_nome: '', descricao: '' });
      queryClient.invalidateQueries({ queryKey: ['lgpd_solicitacoes'] });
    } catch (e) {
      setErro(e?.response?.data?.error || e.message || 'Não foi possível registrar.');
    } finally {
      setEnviando(false);
    }
  };

  const criarIncidente = async (e) => {
    e.preventDefault();
    setErro('');
    setEnviando(true);
    try {
      const res = await base44.functions.invoke('gerenciarLGPD', { acao: 'criar_incidente', ...incidente });
      if (res.data?.error) throw new Error(res.data.error);
      setDialogoIncidente(false);
      setIncidente({ data_ocorrencia: new Date().toISOString().slice(0, 10), descricao: '', dados_afetados: '', medidas: '' });
      queryClient.invalidateQueries({ queryKey: ['lgpd_incidentes'] });
    } catch (e) {
      setErro(e?.response?.data?.error || e.message || 'Não foi possível registrar.');
    } finally {
      setEnviando(false);
    }
  };

  const atualizarStatus = async (id, status) => {
    await base44.functions.invoke('gerenciarLGPD', { acao: 'atualizar_solicitacao', id, status });
    queryClient.invalidateQueries({ queryKey: ['lgpd_solicitacoes'] });
  };

  return (
    <div className="mx-auto max-w-7xl p-4 sm:p-6">
      <header className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-foreground sm:text-2xl">LGPD</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Solicitações de titulares com prazo de 15 dias e registro de incidentes.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setDialogoIncidente(true)}>
            <Plus className="h-4 w-4" />
            Registrar incidente
          </Button>
          <Button onClick={() => setDialogoSolicitacao(true)}>
            <Plus className="h-4 w-4" />
            Nova solicitação
          </Button>
        </div>
      </header>

      {emRisco.length > 0 && (
        <div className="mb-4 flex items-start gap-3 rounded-lg border border-warning/40 bg-warning/5 px-4 py-3">
          <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0 text-warning" />
          <div className="text-sm text-foreground">
            <p className="font-medium">
              {emRisco.length} {emRisco.length === 1 ? 'solicitação vence' : 'solicitações vencem'} em até 3 dias
            </p>
            <p className="text-muted-foreground">
              {emRisco.map((s) => s.protocolo).join(', ')}
            </p>
          </div>
        </div>
      )}

      <Secao titulo="Solicitações de titulares" className="mb-6">
        {isLoading ? (
          <div className="flex h-32 items-center justify-center">
            <div className="h-6 w-6 animate-spin rounded-full border-4 border-primary/20 border-t-primary" />
          </div>
        ) : solicitacoes.length === 0 ? (
          <SemDados texto="Nenhuma solicitação registrada." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th className="py-2 pr-4 font-medium">Protocolo</th>
                  <th className="py-2 pr-4 font-medium">Tipo</th>
                  <th className="py-2 pr-4 font-medium">Titular</th>
                  <th className="py-2 pr-4 font-medium">Empresa</th>
                  <th className="py-2 pr-4 font-medium">Abertura</th>
                  <th className="py-2 pr-4 font-medium">Prazo</th>
                  <th className="py-2 pr-4 font-medium">Status</th>
                  <th className="py-2 font-medium">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {solicitacoes.map((s) => {
                  const dias = diasRestantes(s.prazo);
                  const vencido = dias !== null && dias < 0 && !['concluida', 'recusada'].includes(s.status);
                  return (
                    <tr key={s.id}>
                      <td className="py-2.5 pr-4 font-mono text-xs text-foreground">{s.protocolo}</td>
                      <td className="py-2.5 pr-4 text-foreground">{TIPOS[s.tipo] || s.tipo}</td>
                      <td className="py-2.5 pr-4">
                        <p className="text-foreground">{s.titular_nome}</p>
                        {s.titular_email && <p className="text-xs text-muted-foreground">{s.titular_email}</p>}
                      </td>
                      <td className="py-2.5 pr-4 text-foreground">{s.empresa_nome || '—'}</td>
                      <td className="py-2.5 pr-4 text-muted-foreground">{dataCurta(s.data_solicitacao)}</td>
                      <td className="py-2.5 pr-4 text-foreground">
                        {dataCurta(s.prazo)}
                        {!['concluida', 'recusada'].includes(s.status) && dias !== null && (
                          <span className={`ml-1 text-xs ${vencido || dias <= 3 ? 'text-destructive' : 'text-muted-foreground'}`}>
                            ({vencido ? `${Math.abs(dias)}d em atraso` : `${dias}d restantes`})
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 pr-4">
                        <span
                          className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium ${
                            CORES_STATUS[s.status] || CORES_STATUS.recebida
                          }`}
                        >
                          {STATUS[s.status] || s.status}
                        </span>
                      </td>
                      <td className="py-2.5">
                        {['concluida', 'recusada'].includes(s.status) ? (
                          <span className="text-xs text-muted-foreground">
                            {s.concluida_em ? dataHora(s.concluida_em) : '—'}
                          </span>
                        ) : (
                          <select
                            value={s.status}
                            onChange={(e) => atualizarStatus(s.id, e.target.value)}
                            aria-label={`Atualizar ${s.protocolo}`}
                            className="h-8 rounded-md border border-input bg-background px-2 text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          >
                            <option value="recebida">Recebida</option>
                            <option value="em_analise">Em análise</option>
                            <option value="concluida">Concluída</option>
                            <option value="recusada">Recusada</option>
                          </select>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Secao>

      <Secao titulo="Incidentes de segurança" descricao="Registro com data, descrição, dados afetados e medidas tomadas.">
        {incidentes.length === 0 ? (
          <SemDados texto="Nenhum incidente registrado." />
        ) : (
          <div className="space-y-3">
            {incidentes.map((i) => (
              <div key={i.id} className="rounded-lg border border-border p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-medium text-foreground">{dataCurta(i.data_ocorrencia)}</p>
                  <span className="rounded-full border border-border px-2 py-0.5 text-xs text-muted-foreground">
                    {i.status}
                  </span>
                </div>
                <p className="mt-1 text-sm text-foreground">{i.descricao}</p>
                {i.dados_afetados && (
                  <p className="mt-1 text-xs text-muted-foreground">Dados afetados: {i.dados_afetados}</p>
                )}
                {i.medidas && <p className="mt-1 text-xs text-muted-foreground">Medidas: {i.medidas}</p>}
              </div>
            ))}
          </div>
        )}
      </Secao>

      <Dialog open={dialogoSolicitacao} onOpenChange={setDialogoSolicitacao}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Nova solicitação de titular</DialogTitle>
            <DialogDescription>O prazo de 15 dias é calculado automaticamente.</DialogDescription>
          </DialogHeader>
          <form onSubmit={criarSolicitacao} className="space-y-3">
            <div>
              <Label>Tipo</Label>
              <select
                value={form.tipo}
                onChange={(e) => setForm({ ...form, tipo: e.target.value })}
                className="mt-1 h-9 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground"
              >
                {Object.entries(TIPOS).map(([valor, rotulo]) => (
                  <option key={valor} value={valor}>
                    {rotulo}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Label>Nome do titular</Label>
              <Input
                className="mt-1"
                value={form.titular_nome}
                onChange={(e) => setForm({ ...form, titular_nome: e.target.value })}
                required
              />
            </div>
            <div>
              <Label>E-mail do titular</Label>
              <Input
                className="mt-1"
                type="email"
                value={form.titular_email}
                onChange={(e) => setForm({ ...form, titular_email: e.target.value })}
              />
            </div>
            <div>
              <Label>Empresa</Label>
              <Input
                className="mt-1"
                value={form.empresa_nome}
                onChange={(e) => setForm({ ...form, empresa_nome: e.target.value })}
              />
            </div>
            <div>
              <Label>Descrição</Label>
              <Textarea
                className="mt-1"
                rows={3}
                value={form.descricao}
                onChange={(e) => setForm({ ...form, descricao: e.target.value })}
              />
            </div>
            {erro && <p className="text-sm text-destructive">{erro}</p>}
            <Button type="submit" className="w-full" disabled={enviando}>
              {enviando ? 'Registrando...' : 'Registrar solicitação'}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={dialogoIncidente} onOpenChange={setDialogoIncidente}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Registrar incidente</DialogTitle>
            <DialogDescription>Descreva o ocorrido, os dados afetados e as medidas adotadas.</DialogDescription>
          </DialogHeader>
          <form onSubmit={criarIncidente} className="space-y-3">
            <div>
              <Label>Data da ocorrência</Label>
              <Input
                className="mt-1"
                type="date"
                value={incidente.data_ocorrencia}
                onChange={(e) => setIncidente({ ...incidente, data_ocorrencia: e.target.value })}
              />
            </div>
            <div>
              <Label>Descrição</Label>
              <Textarea
                className="mt-1"
                rows={3}
                value={incidente.descricao}
                onChange={(e) => setIncidente({ ...incidente, descricao: e.target.value })}
                required
              />
            </div>
            <div>
              <Label>Dados afetados</Label>
              <Input
                className="mt-1"
                value={incidente.dados_afetados}
                onChange={(e) => setIncidente({ ...incidente, dados_afetados: e.target.value })}
              />
            </div>
            <div>
              <Label>Medidas tomadas</Label>
              <Textarea
                className="mt-1"
                rows={2}
                value={incidente.medidas}
                onChange={(e) => setIncidente({ ...incidente, medidas: e.target.value })}
              />
            </div>
            {erro && <p className="text-sm text-destructive">{erro}</p>}
            <Button type="submit" className="w-full" disabled={enviando}>
              {enviando ? 'Registrando...' : 'Registrar incidente'}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}