import { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

export default function PlacaInline({ processo, placa, editavel = true }) {
  const queryClient = useQueryClient();
  const [editando, setEditando] = useState(false);
  const [valor, setValor] = useState(placa || '');
  const [salvando, setSalvando] = useState(false);

  if (!editavel) {
    return placa ? (
      <span className="text-xs font-mono bg-muted px-1.5 py-0.5 rounded text-foreground">{placa}</span>
    ) : null;
  }

  async function salvar() {
    const limpa = valor.trim().toUpperCase().replace(/\s+/g, '');
    setEditando(false);
    if (limpa === (placa || '')) return;
    setSalvando(true);
    try {
      await base44.functions.invoke('salvarRegistro', {
        entidade: 'Processo',
        operacao: 'update',
        id: processo.id,
        dados: { placa_veiculo: limpa },
      });
      await queryClient.invalidateQueries({ queryKey: ['processos'] });
      toast.success('Placa salva.');
    } catch {
      toast.error('Não foi possível salvar a placa.');
    } finally {
      setSalvando(false);
    }
  }

  if (editando) {
    return (
      <input
        autoFocus
        value={valor}
        disabled={salvando}
        onChange={(e) => setValor(e.target.value.toUpperCase())}
        onBlur={salvar}
        onKeyDown={(e) => {
          if (e.key === 'Enter') salvar();
          if (e.key === 'Escape') { setValor(placa || ''); setEditando(false); }
        }}
        onClick={(e) => e.stopPropagation()}
        placeholder="ABC1D23"
        aria-label="Placa do veículo"
        className="w-24 rounded border border-border bg-background px-1.5 py-0.5 text-xs font-mono uppercase text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
      />
    );
  }

  return (
    <button
      type="button"
      onClick={(e) => { e.preventDefault(); e.stopPropagation(); setValor(placa || ''); setEditando(true); }}
      title={placa ? 'Editar placa' : 'Adicionar placa'}
      className={
        placa
          ? 'text-xs font-mono bg-muted px-1.5 py-0.5 rounded text-foreground hover:bg-muted/60'
          : 'text-xs font-mono px-1.5 py-0.5 rounded border border-dashed border-border text-muted-foreground hover:border-primary hover:text-primary'
      }
    >
      {placa || '+ placa'}
    </button>
  );
}