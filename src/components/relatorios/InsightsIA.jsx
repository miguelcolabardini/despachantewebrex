import { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { gerarPriorizacao, gerarInsightsFinanceiros, gerarInsightsExecutivos } from '@/utils/aiHelpers';
import { Loader2, Sparkles, TrendingUp, Target } from 'lucide-react';

const ACOES = [
  { id: 'priorizacao', titulo: 'Priorizar processos', icone: Target, ajuda: 'Mostra quais processos pedem atenção primeiro.' },
  { id: 'financeiro', titulo: 'Insight financeiro', icone: TrendingUp, ajuda: 'Aponta o que fazer com recebimentos e inadimplência.' },
  { id: 'executivo', titulo: 'Insight executivo', icone: Sparkles, ajuda: 'Resume gargalos e riscos da operação.' },
];

function emLinhas(resultado) {
  if (!resultado) return [];
  if (typeof resultado === 'string') return [resultado];
  const lista = Array.isArray(resultado) ? resultado : resultado.insights || resultado.prioridades || null;
  if (Array.isArray(lista)) {
    return lista
      .map(item => (typeof item === 'string'
        ? item
        : item.insight || [item.prioridade, item.motivo].filter(Boolean).join(' — ')))
      .filter(Boolean);
  }
  return [JSON.stringify(resultado)];
}

export default function InsightsIA({ processos, clientes, cobrancas }) {
  const [carregando, setCarregando] = useState('');
  const [resultado, setResultado] = useState([]);
  const [erro, setErro] = useState('');

  async function executar(id) {
    setCarregando(id);
    setErro('');
    setResultado([]);
    try {
      let res;
      if (id === 'priorizacao') {
        res = await gerarPriorizacao({ processos, clientes, cobrancas });
      } else if (id === 'financeiro') {
        res = await gerarInsightsFinanceiros({ cobrancas, clientes });
      } else {
        const [documentos, assinaturas] = await Promise.all([
          base44.entities.Documento.list('-created_date', 200).catch(() => []),
          base44.entities.AssinaturaDocumento.list('-created_date', 200).catch(() => []),
        ]);
        res = await gerarInsightsExecutivos({ processos, cobrancas, documentos, assinaturas });
      }
      setResultado(emLinhas(res));
    } catch (e) {
      setErro(e.message || 'Não foi possível gerar agora. Tente novamente.');
    } finally {
      setCarregando('');
    }
  }

  return (
    <div className="bg-card rounded-xl border border-border p-5 shadow-sm mb-6">
      <h2 className="text-sm font-semibold mb-1 flex items-center gap-2">
        <Sparkles className="w-4 h-4 text-primary" /> Insights do assistente
      </h2>
      <p className="text-xs text-muted-foreground mb-4">
        Gerado quando você clica, com base nos seus próprios dados.
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {ACOES.map(({ id, titulo, icone: Icone, ajuda }) => (
          <button
            key={id}
            type="button"
            onClick={() => executar(id)}
            disabled={!!carregando}
            className="text-left p-3 rounded-lg border border-border hover:border-primary/40 hover:bg-muted/30 transition-colors disabled:opacity-60 min-h-12"
          >
            <div className="flex items-center gap-2 mb-1">
              {carregando === id
                ? <Loader2 className="w-4 h-4 animate-spin text-primary" />
                : <Icone className="w-4 h-4 text-primary" />}
              <span className="text-sm font-medium text-foreground">{titulo}</span>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">{ajuda}</p>
          </button>
        ))}
      </div>

      {erro && <p className="text-xs text-destructive mt-3 leading-relaxed">{erro}</p>}

      {resultado.length > 0 && (
        <ul className="mt-4 space-y-2">
          {resultado.map((linha, i) => (
            <li key={i} className="text-sm text-foreground/90 leading-relaxed flex gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-primary mt-2 shrink-0" />
              <span>{linha}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}