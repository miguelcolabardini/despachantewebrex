import { useState } from 'react';
import { format } from 'date-fns';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

const brl = (v) => `R$ ${(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`;

export default function PagamentoDialog({ cobranca, onClose, onConfirm, saving }) {
  const total = cobranca?.valor || 0;
  const jaPago = cobranca?.valor_pago || 0;
  const restante = Math.max(0, Math.round((total - jaPago) * 100) / 100);
  const [valor, setValor] = useState(restante.toFixed(2).replace('.', ','));
  const [data, setData] = useState(format(new Date(), 'yyyy-MM-dd'));

  const pagoAgora = Number(String(valor).replace(',', '.')) || 0;
  const falta = Math.round((restante - pagoAgora) * 100) / 100;
  const invalido = pagoAgora <= 0 || falta < 0;

  return (
    <Dialog open onOpenChange={(aberto) => { if (!aberto) onClose(); }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Registrar pagamento</DialogTitle>
          <DialogDescription>
            {cobranca?.descricao || 'Cobrança'} • total {brl(total)}
            {jaPago > 0 && ` • já pago ${brl(jaPago)}`}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div>
            <Label htmlFor="valor-pago">Valor pago agora</Label>
            <Input
              id="valor-pago"
              type="text"
              inputMode="decimal"
              value={valor}
              onChange={(e) => setValor(e.target.value)}
              className="mt-1"
            />
          </div>
          <div>
            <Label htmlFor="data-pagamento">Data do pagamento</Label>
            <Input
              id="data-pagamento"
              type="date"
              value={data}
              onChange={(e) => setData(e.target.value)}
              className="mt-1"
            />
          </div>
          <p className={`text-xs ${invalido ? 'text-destructive' : 'text-muted-foreground'}`}>
            {pagoAgora <= 0
              ? 'Informe um valor maior que zero.'
              : falta < 0
                ? `O valor passa do saldo em aberto (${brl(restante)}).`
                : falta > 0
                  ? `Restará ${brl(falta)} em aberto.`
                  : 'Esta cobrança será quitada.'}
          </p>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button disabled={invalido || saving} onClick={() => onConfirm(pagoAgora, data)}>
            Confirmar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}