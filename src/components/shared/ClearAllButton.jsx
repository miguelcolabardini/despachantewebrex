import { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from '@/components/ui/alert-dialog';
import { Trash2, AlertTriangle, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { resolveEmpresaId } from '@/utils/tenantHelper';
import { useAuth } from '@/lib/AuthContext';

export default function ClearAllButton({ entityName, queryKey, onCleared, onClear, label = 'Limpar Tudo' }) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleClear() {
    setLoading(true);
    try {
      // onClear: exclusão personalizada que devolve { ok, mensagem } (ex.: documentos com link no Drive).
      if (onClear) {
        const r = await onClear();
        if (!r.ok) { toast.error(r.mensagem); setOpen(false); if (onCleared) onCleared(); return; }
      } else {
        const empresaId = resolveEmpresaId(user);
        await base44.entities[entityName].deleteMany({ empresa_id: empresaId });
      }
      toast.success('Todos os registros foram excluídos.');
      setOpen(false);
      if (onCleared) onCleared();
    } catch (err) {
      toast.error('Erro ao excluir: ' + (err.message || 'tente novamente.'));
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <Button
        size="sm"
        variant="outline"
        className="gap-2 h-8 text-xs text-destructive border-destructive/30 hover:bg-destructive/5"
        onClick={() => setOpen(true)}
      >
        <Trash2 className="w-3.5 h-3.5" /> {label}
      </Button>

      <AlertDialog open={open} onOpenChange={(v) => !loading && setOpen(v)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-destructive" />
              Excluir todos os registros?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Esta ação irá <strong className="text-destructive">excluir permanentemente</strong> todos os
              registros da sua empresa. Esta operação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={loading}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => { e.preventDefault(); handleClear(); }}
              disabled={loading}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin mr-1" /> : <Trash2 className="w-4 h-4 mr-1" />}
              Sim, excluir tudo
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}