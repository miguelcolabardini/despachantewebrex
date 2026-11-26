import { useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { Button } from '@/components/ui/button';
import { base44 } from '@/api/base44Client';
import { toast } from 'sonner';

// Mostra a validade do código do portal e permite renovar por mais 90 dias (mesmo link).
export default function PortalValidadeCodigo({ cliente }) {
  const [expiraEm, setExpiraEm] = useState(cliente.portal_token_expira_em || null);
  const [renovando, setRenovando] = useState(false);
  const expirado = !expiraEm || parseISO(expiraEm).getTime() < Date.now();

  async function renovar() {
    setRenovando(true);
    try {
      const res = await base44.functions.invoke('portalGerarToken', { cliente_id: cliente.id, renovar: true });
      setExpiraEm(res.data.portal_token_expira_em);
      toast.success('Validade do link renovada por 90 dias.');
    } catch (err) {
      toast.error(err?.response?.data?.error || 'Não foi possível renovar o link.');
    } finally {
      setRenovando(false);
    }
  }

  return (
    <div className="flex items-center gap-2 text-xs">
      <span className={expirado ? 'text-destructive font-medium' : 'text-muted-foreground'}>
        {expirado ? 'Link expirado' : `Válido até ${format(parseISO(expiraEm), 'dd/MM/yyyy')}`}
      </span>
      <Button size="sm" variant="ghost" className="h-7 text-xs gap-1" onClick={renovar} disabled={renovando}>
        <RefreshCw className={`w-3 h-3 ${renovando ? 'animate-spin' : ''}`} /> {renovando ? 'Renovando...' : 'Renovar validade'}
      </Button>
    </div>
  );
}