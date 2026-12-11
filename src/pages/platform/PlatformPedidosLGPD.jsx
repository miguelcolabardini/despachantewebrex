import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import SemDados from '@/components/platform/SemDados';
import Secao from '@/components/platform/Secao';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { dataCurta, dataHora } from '@/utils/formatoPlataforma';
import { toast } from 'sonner';

const TIPOS = {
  acesso: 'Acesso',
  correcao: 'Correção',
  exclusao: 'Exclusão',
  portabilidade: 'Portabilidade',
  compartilhamento: 'Compartilhamento',
  revogacao: 'Revogação',
  outro: 'Outro',
};

const STATUS = {
  recebido: 'Recebido',
  em_analise: 'Em análise',
  concluido: 'Concluído',
  negado: 'Negado',
};

const CORES = {
  recebido: 'text-muted-foreground border-border',
  em_analise: 'text-warning border-warning/40',
  concluido: 'text-success border-success/40',
  negado: 'text-destructive border-destructive/40',
};

const FINAIS = ['concluido', 'negado'];

const diasRestantes = (prazo) => {
  if (!prazo) return null;
  const alvo = new Date(prazo).getTime();
  if (isNaN(alvo)) return null;
  return Math.ceil((alvo - Date.now()) / 86400000);
};

export default function PlatformPedidosLGPD() {
  const queryClient = useQueryClient();
  const [filtro, setFiltro] = useState('todos');
  const [selecionado, setSelecionado] = useState(null);
  const [status, setStatus] = useState('em_analise');
  const [resposta, setResposta] = useState('');
  const [salvando, setSalvando] = useState(false);

  const { data: pedidos = [], isLoading } = useQuery({
    queryKey: ['pedidos_lgpd'],
    queryFn: () => base44.entities.PedidoLGPD.list('-criado_em', 200),
  });

  const visiveis = useMemo(() => {
    const lista = filtro === 'todos' ? pedidos : pedidos.filter((p) => p.status === filtro);
    return [...lista].sort((a, b) => {
      const da = diasRestantes(a.prazo_resposta);
      const db = diasRestantes(b.prazo_resposta);
      return (da ?? 9999) - (db ?? 9999);
    });
  }, [pedidos, filtro]);

  const emRisco = useMemo(
    () =>
      (pedidos || []).filter((p) => {
        if (FINAIS.includes(p.status)) return false;
        const dias = diasRestantes(p.prazo_resposta);
        return dias !== null && dias <= 3;
      }),
    [pedidos]
  );

  const abrir = (pedido) => {
    setSelecionado(pedido);
    setStatus(pedido.status === 'recebido' ? 'em_analise' : pedido.status);
    setResposta(pedido.resposta || '');
  };

  const salvar = async () => {
    if (!selecionado) return;
    setSalvando(true);
    try {
      const me = await base44.auth.me();
      await base44.entities.PedidoLGPD.update(selecionado.id, {
        status,
        resposta,
        atendido_por: me?.email || '',
      });
      toast.success('Pedido atualizado.');
      setSelecionado(null);
      queryClient.invalidateQueries({ queryKey: ['pedidos_lgpd'] });
    } catch {
      toast.error('Não foi possível atualizar o pedido.');
    } finally {
      setSalvando(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl p-4 sm:p-6">
      <header className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-foreground sm:text-2xl">Pedidos LGPD</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Pedidos enviados pela página pública /lgpd. O prazo de resposta é de 15 dias.
          </p>
        </div>
        <div>
          <Label htmlFor="filtro-status" className="text-xs text-muted-foreground">
            Filtrar por status
          </Label>
          <select
            id="filtro-status"
            value={filtro}
            onChange={(e) => setFiltro(e.target.value)}
            className="mt-1 h-10 w-full min-w-[180px] rounded-md border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="todos">Todos</option>
            <option value="recebido">Recebidos</option>
            <option value="em_analise">Em análise</option>
            <option value="concluido">Concluídos</option>
            <option value="negado">Negados</option>
          </select>
        </div>
      </header>

      {emRisco.length > 0 && (
        <div className="mb-4 flex items-start gap-3 rounded-lg border border-destructive/40 bg-destructive/5 px-4 py-3">
          <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0 text-destructive" />
          <div className="text-sm text-foreground">
            <p className="font-medium">
              {emRisco.length} {emRisco.length === 1 ? 'pedido está' : 'pedidos estão'} a 3 dias ou menos
              do prazo
            </p>
            <p className="text-muted-foreground">
              {emRisco.map((p) => p.protocolo || p.id).join(', ')}
            </p>
          </div>
        </div>
      )}

      <Secao titulo="Pedidos de titulares">
        {isLoading ? (
          <div className="flex h-32 items-center justify-center">
            <div className="h-6 w-6 animate-spin rounded-full border-4 border-primary/20 border-t-primary" />
          </div>
        ) : visiveis.length === 0 ? (
          <SemDados texto="Nenhum pedido para este filtro." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th className="py-2 pr-4 font-medium">Protocolo</th>
                  <th className="py-2 pr-4 font-medium">Tipo</th>
                  <th className="py-2 pr-4 font-medium">Titular</th>
                  <th className="py-2 pr-4 font-medium">Recebido</th>
                  <th className="py-2 pr-4 font-medium">Prazo</th>
                  <th className="py-2 pr-4 font-medium">Status</th>
                  <th className="py-2 font-medium">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {visiveis.map((p) => {
                  const dias = diasRestantes(p.prazo_resposta);
                  const urgente = !FINAIS.includes(p.status) && dias !== null && dias <= 3;
                  return (
                    <tr key={p.id} className={urgente ? 'bg-destructive/5' : undefined}>
                      <td className="py-2.5 pr-4 font-mono text-xs text-foreground">{p.protocolo || '—'}</td>
                      <td className="py-2.5 pr-4 text-foreground">{TIPOS[p.tipo] || p.tipo}</td>
                      <td className="py-2.5 pr-4">
                        <p className="text-foreground">{p.nome}</p>
                        <p className="text-xs text-muted-foreground">{p.email}</p>
                      </td>
                      <td className="py-2.5 pr-4 text-muted-foreground">
                        {p.criado_em ? dataHora(p.criado_em) : '—'}
                      </td>
                      <td className={`py-2.5 pr-4 ${urgente ? 'font-semibold text-destructive' : 'text-foreground'}`}>
                        {p.prazo_resposta ? dataCurta(p.prazo_resposta) : '—'}
                        {!FINAIS.includes(p.status) && dias !== null && (
                          <span className="ml-1 text-xs">
                            ({dias < 0 ? `${Math.abs(dias)}d em atraso` : `${dias}d`})
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 pr-4">
                        <span
                          className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium ${
                            CORES[p.status] || CORES.recebido
                          }`}
                        >
                          {STATUS[p.status] || p.status}
                        </span>
                      </td>
                      <td className="py-2.5">
                        <Button size="sm" variant="outline" onClick={() => abrir(p)}>
                          Responder
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Secao>

      <Dialog open={!!selecionado} onOpenChange={(aberto) => !aberto && setSelecionado(null)}>
        <DialogContent className="max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Responder {selecionado?.protocolo || 'pedido'}</DialogTitle>
            <DialogDescription>
              {selecionado ? `${TIPOS[selecionado.tipo] || selecionado.tipo} · ${selecionado.email}` : ''}
            </DialogDescription>
          </DialogHeader>

          {selecionado && (
            <div className="space-y-4">
              <div className="rounded-lg border border-border bg-muted/40 p-3 text-sm text-foreground">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">Descrição do titular</p>
                <p className="mt-1 whitespace-pre-wrap">{selecionado.descricao}</p>
              </div>

              <div>
                <Label htmlFor="pedido-status">Status</Label>
                <select
                  id="pedido-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  className="mt-1 h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <option value="recebido">Recebido</option>
                  <option value="em_analise">Em análise</option>
                  <option value="concluido">Concluído</option>
                  <option value="negado">Negado</option>
                </select>
              </div>

              <div>
                <Label htmlFor="pedido-resposta">Resposta ao titular</Label>
                <Textarea
                  id="pedido-resposta"
                  className="mt-1"
                  rows={4}
                  value={resposta}
                  onChange={(e) => setResposta(e.target.value)}
                  placeholder="Descreva o que foi feito ou o motivo da negativa."
                />
              </div>

              <Button onClick={salvar} disabled={salvando} className="w-full">
                {salvando ? 'Salvando...' : 'Salvar resposta'}
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}