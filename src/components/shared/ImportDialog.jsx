import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import useImportacao from '@/hooks/useImportacao';
import ImportacaoFluxo from '@/components/importacao/ImportacaoFluxo';

export default function ImportDialog({ open, onOpenChange, entidade, onSuccess }) {
  const imp = useImportacao(entidade, onSuccess);

  return (
    <Dialog open={open} onOpenChange={(v) => { if (imp.processando) return; if (!v) imp.reset(); onOpenChange(v); }}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Importar {imp.config.label}</DialogTitle>
        </DialogHeader>
        <ImportacaoFluxo imp={imp} />
      </DialogContent>
    </Dialog>
  );
}