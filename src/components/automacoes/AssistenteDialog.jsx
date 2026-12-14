import { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  gerarMensagemProcesso, gerarFollowup, gerarResumoProcesso,
} from '@/utils/aiHelpers';
import { Loader2, Copy, Check, Search, Sparkles } from 'lucide-react';

const TITULOS = {
  mensagem: 'Gerar mensagem',
  followup: 'Follow-up de cobrança',
  resumo: 'Resumo do processo',
};

export default function AssistenteDialog({ tipo, aberto, onOpenChange, onConcluido }) {
  const [busca, setBusca] = useState('');
  const [processos, setProcessos] = useState([]);
  const [carregandoLista, setCarregandoLista] = useState(false);
  const [selecionado, setSelecionado] = useState(null);
  const [gerando, setGerando] = useState(false);
  const [resultado, setResultado] = useState('');
  const [erro, setErro] = useState('');
  const [copiado, setCopiado] = useState(false);

  useEffect(() => {
    if (!aberto) return;
    setBusca('');
    setSelecionado(null);
    setResultado('');
    setErro('');
    setCopiado(false);
    setCarregandoLista(true);
    base44.entities.Processo.list('-created_date', 30)
      .then(res => setProcessos(Array.isArray(res) ? res : res?.items || []))
      .catch(() => setProcessos([]))
      .finally(() => setCarregandoLista(false));
  }, [aberto]);

  const termo = busca.trim().toLowerCase();
  const filtrados = termo
    ? processos.filter(p =>
        (p.numero || '').toLowerCase().includes(termo)
        || (p.nome_cliente || '').toLowerCase().includes(termo)
        || (p.placa_veiculo || '').toLowerCase().includes(termo))
    : processos;

  async function gerar() {
    if (!selecionado) return;
    setGerando(true);
    setErro('');
    setResultado('');
    try {
      const [cliente, cobrancas] = await Promise.all([
        selecionado.cliente_id
          ? base44.entities.Cliente.get(selecionado.cliente_id).catch(() => null)
          : Promise.resolve(null),
        base44.entities.Cobranca.filter({ processo_id: selecionado.id }).catch(() => []),
      ]);

      let texto = '';
      if (tipo === 'mensagem') {
        texto = await gerarMensagemProcesso({ processo: selecionado, cliente });
      } else if (tipo === 'followup') {
        texto = await gerarFollowup({ processo: selecionado, cliente, cobrancas });
      } else {
        const [veiculo, tipoServico] = await Promise.all([
          selecionado.veiculo_id
            ? base44.entities.Veiculo.get(selecionado.veiculo_id).catch(() => null)
            : Promise.resolve(null),
          selecionado.tipo_servico_id
            ? base44.entities.TipoServico.get(selecionado.tipo_servico_id).catch(() => null)
            : Promise.resolve(null),
        ]);
        texto = await gerarResumoProcesso({ processo: selecionado, cliente, veiculo, tipoServico, cobrancas });
      }

      setResultado(texto || '');
      if (texto) onConcluido?.();
    } catch (e) {
      setErro(e.message || 'Não foi possível gerar agora. Tente novamente.');
    } finally {
      setGerando(false);
    }
  }

  async function copiar() {
    try {
      await navigator.clipboard.writeText(resultado);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch { /* sem permissão de área de transferência */ }
  }

  return (
    <Dialog open={aberto} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{TITULOS[tipo] || 'Assistente'}</DialogTitle>
          <DialogDescription>Escolha o processo e o assistente escreve o texto para você.</DialogDescription>
        </DialogHeader>

        {!resultado && (
          <div className="space-y-3">
            <div className="relative">
              <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                value={busca}
                onChange={e => setBusca(e.target.value)}
                placeholder="Buscar por número, cliente ou placa"
                className="pl-9"
              />
            </div>

            <div className="max-h-64 overflow-y-auto scrollbar-thin border border-border rounded-lg divide-y divide-border">
              {carregandoLista ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
                </div>
              ) : filtrados.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8 px-4">
                  Nenhum processo encontrado.
                </p>
              ) : filtrados.map(p => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSelecionado(p)}
                  className={`w-full text-left px-3 py-3 transition-colors min-h-12 ${
                    selecionado?.id === p.id ? 'bg-primary/10' : 'hover:bg-muted/50'
                  }`}
                >
                  <p className="text-sm font-medium text-foreground">
                    #{p.numero || p.id.slice(-6).toUpperCase()}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {p.nome_cliente || '—'}{p.placa_veiculo ? ` · ${p.placa_veiculo}` : ''}
                  </p>
                </button>
              ))}
            </div>

            {erro && (
              <p className="text-xs text-destructive leading-relaxed">{erro}</p>
            )}

            <Button onClick={gerar} disabled={!selecionado || gerando} className="w-full gap-2">
              {gerando ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              {gerando ? 'Escrevendo...' : 'Gerar texto'}
            </Button>
          </div>
        )}

        {resultado && (
          <div className="space-y-3">
            <div className="rounded-lg border border-border bg-muted/30 p-3">
              <p className="text-sm text-foreground whitespace-pre-wrap leading-relaxed">{resultado}</p>
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <Button variant="outline" onClick={copiar} className="flex-1 gap-2">
                {copiado ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                {copiado ? 'Copiado' : 'Copiar'}
              </Button>
              <Button
                variant="outline"
                onClick={() => { setResultado(''); setErro(''); }}
                className="flex-1"
              >
                Escolher outro processo
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}