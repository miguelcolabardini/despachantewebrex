import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Share2, Link2Off, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { acaoDrive, avisarAuditoria, emRisco } from '@/utils/documentosDrive';

// Ações de link para documentos enviados ao Drive pelo sistema (privados por padrão).
export default function CompartilharDrive({ documento, onChange }) {
  const qc = useQueryClient();
  const [confirmar, setConfirmar] = useState(false);
  const [loading, setLoading] = useState(false);

  if (!documento.drive_file_id) return null;
  const ativo = emRisco(documento);
  const naoConfirmado = ['revogacao_pendente', 'erro_revogacao'].includes(documento.estado_compartilhamento);

  async function executar(acao) {
    setLoading(true);
    const data = await acaoDrive(acao, { documento_id: documento.id });
    avisarAuditoria(data);
    if (data.sucesso && acao === 'compartilhar') {
      await navigator.clipboard?.writeText(documento.file_url).catch(() => {});
      toast.success('Link gerado e copiado. Envie ao cliente.');
    } else if (data.sucesso) {
      toast.success('Link desativado e confirmado no Google Drive. O arquivo está privado.');
    } else {
      toast.error(data.mensagem || data.error || 'Não foi possível concluir a operação.');
    }
    setLoading(false);
    setConfirmar(false);
    qc.invalidateQueries({ queryKey: ['links-drive'] });
    onChange?.();
  }

  if (ativo) {
    return (
      <span className="inline-flex items-center gap-1">
        <Button size="sm" variant="ghost" className="h-7 text-xs gap-1 text-destructive" disabled={loading} onClick={() => executar('revogar')}>
          {loading ? <Loader2 className="w-3 h-3 animate-spin" /> : <Link2Off className="w-3 h-3" />} Desativar link
        </Button>
        {naoConfirmado && <span className="text-[11px] text-destructive">Desativação não confirmada</span>}
      </span>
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