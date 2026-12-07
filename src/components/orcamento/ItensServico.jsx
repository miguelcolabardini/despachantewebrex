import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Plus, X } from 'lucide-react';
import { subtotalItem, subtotalItens, formatarBRL } from '@/utils/orcamentoCalculo';

export default function ItensServico({ itens, onChange }) {
  function update(i, field, value) {
    const novos = [...itens];
    novos[i] = { ...novos[i], [field]: value };
    onChange(novos);
  }

  function add() {
    onChange([...itens, { descricao: '', quantidade: 1, valor: 0 }]);
  }

  function remove(i) {
    onChange(itens.filter((_, idx) => idx !== i));
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <span className="text-sm font-medium text-foreground">Itens do Serviço</span>
        <Button type="button" size="sm" variant="outline" onClick={add} className="h-7 text-xs gap-1">
          <Plus className="w-3 h-3" /> Adicionar item
        </Button>
      </div>

      {itens.length === 0 && (
        <p className="text-xs text-muted-foreground py-2">Nenhum item. Clique em "Adicionar item".</p>
      )}

      {itens.length > 0 && (
        <div className="hidden sm:flex gap-2 text-[11px] text-muted-foreground mb-1 pr-6">
          <span className="flex-1">Descrição</span>
          <span className="w-16">Qtd</span>
          <span className="w-28">Valor unitário</span>
          <span className="w-24 text-right">Subtotal</span>
        </div>
      )}

      <div className="space-y-2">
        {itens.map((it, i) => (
          <div key={i} className="flex flex-wrap sm:flex-nowrap gap-2 items-center">
            <Input
              value={it.descricao}
              onChange={e => update(i, 'descricao', e.target.value)}
              placeholder="Descrição do serviço"
              className="w-full sm:flex-1 h-8 text-sm"
            />
            <Input
              type="number"
              min="1"
              value={it.quantidade ?? 1}
              onChange={e => update(i, 'quantidade', parseInt(e.target.value, 10) || 1)}
              className="w-16 h-8 text-sm"
            />
            <Input
              type="number"
              value={it.valor}
              onChange={e => update(i, 'valor', parseFloat(e.target.value) || 0)}
              placeholder="R$"
              className="w-28 h-8 text-sm"
            />
            <span className="w-24 text-right text-xs font-medium">{formatarBRL(subtotalItem(it))}</span>
            <button
              type="button"
              onClick={() => remove(i)}
              className="text-muted-foreground hover:text-destructive flex-shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>

      {itens.length > 0 && (
        <div className="flex justify-end mt-2">
          <span className="text-xs text-muted-foreground">Subtotal: {formatarBRL(subtotalItens(itens))}</span>
        </div>
      )}
    </div>
  );
}