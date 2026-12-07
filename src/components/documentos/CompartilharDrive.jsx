import { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Share2, Link2Off, Loader2 } from 'lucide-react';
import { toast } from 'sonner';

const MSG_FALHA = 'Não foi possível conectar ao Google Drive. Tente novamente ou fale com o suporte.';

// Ações de link para documentos enviados ao Drive pelo sistema (privados por padrão).
export default function CompartilharDrive({ documento, onChange }) {
  const [confirmar, setConfirmar] = useState(false);
  const [loading, setLoading] = useState(false);

  if (!documento.drive_file_id) return null;

  async function executar(acao) {
    setLoading(true);
    try {
      const res = await base44.functions.invoke('driveDocumento', { acao, documento_id: documento.id });
      if (!res.data?.sucesso) throw new Error();
      if (acao === 'compartilhar') {
        await navigator.clipboard?.writeText(documento.file_url).catch(() => {});
        toast.success('Link gerado e copiado. Envie ao cliente.');
      } else {
        toast.success('Link desativado. O arquivo voltou a ser privado.');
      }
      onChange?.();
    } catch {
      toast.error(MSG_FALHA);
    } finally {
      setLoading(false);
      setConfirmar(false);
    }
  }

  if (documento.compartilhado_em) {
    return (
      <Button size="sm" variant="ghost" className="h-7 text-xs gap-1 text-destructive" disabled={loading} onClick={() => executar('revogar')}>
        {loading ? <Loader2 className="w-3 h-3 animate-spin" /> : <Link2Off className="w-3 h-3" />} Desativar link
      </Button>
    );
  }

  return (
    <>
      <Button size="sm" variant="ghost" className="h-7 text-xs gap-1" disabled={loading} onClick={() => setConfirmar(true)}>
        {loading ? <Loader2 className="w-3 h-3 animate-spin" /> : <Share2 className="w-3 h-3" />} Gerar link para o cliente
      </Button>
      <AlertDialog open={confirmar} onOpenChange={setConfirmar}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Gerar link para o cliente</AlertDialogTitle>
            <AlertDialogDescription>
              Qualquer pessoa com este link poderá ver o documento. Desative o link assim que o cliente não precisar mais dele.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={loading}>Cancelar</AlertDialogCancel>
            <AlertDialogAction disabled={loading} onClick={(e) => { e.preventDefault(); executar('compartilhar'); }}>
              {loading ? 'Gerando...' : 'Gerar link'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}