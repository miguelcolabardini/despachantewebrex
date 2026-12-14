import { Switch } from '@/components/ui/switch';

export default function AutomacaoToggle({ titulo, descricao, ativo, onToggle, salvando }) {
  return (
    <div className="flex items-start justify-between gap-4 py-4">
      <div className="min-w-0">
        <p className="text-sm font-semibold text-foreground">{titulo}</p>
        <p className="text-xs text-muted-foreground mt-1 leading-relaxed">{descricao}</p>
      </div>
      <div className="shrink-0 flex items-center h-11">
        <Switch
          checked={ativo}
          onCheckedChange={onToggle}
          disabled={salvando}
          aria-label={titulo}
        />
      </div>
    </div>
  );
}