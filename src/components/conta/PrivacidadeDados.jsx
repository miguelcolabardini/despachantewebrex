import { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useAuth } from '@/lib/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Download, Loader2, ShieldAlert, Trash2 } from 'lucide-react';
import { toast } from 'sonner';

const PALAVRA = 'EXCLUIR';

export default function PrivacidadeDados() {
  const { user, logout } = useAuth();
  const [exportando, setExportando] = useState(false);
  const [confirmando, setConfirmando] = useState(false);
  const [palavra, setPalavra] = useState('');
  const [excluindo, setExcluindo] = useState(false);

  const dono = !!user && (!user.empresa_id || user.empresa_id === user.id);
  const administrador = dono || user?.role === 'super_admin' || user?.perfil_interno === 'administrador';
  const podeExcluir = dono && user?.role !== 'super_admin';

  if (!administrador) return null;

  const exportar = async () => {
    setExportando(true);
    try {
      const res = await base44.functions.invoke('exportarDadosEmpresa', {});
      const dados = res?.data;
      if (!dados || dados.error) throw new Error(dados?.error || 'sem dados');
      const blob = new Blob([JSON.stringify(dados, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `despachantewebrex-dados-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      toast.success('Arquivo gerado com os dados da sua empresa.');
    } catch {
      toast.error('Não foi possível exportar os dados.');
    } finally {
      setExportando(false);
    }
  };

  const excluir = async () => {
    if (palavra.trim().toUpperCase() !== PALAVRA) return;
    setExcluindo(true);
    try {
      const res = await base44.functions.invoke('excluirContaEmpresa', {
        confirmacao: palavra.trim().toUpperCase(),
      });
      if (res?.data?.error) throw new Error(res.data.error);
      setConfirmando(false);
      toast.success('Conta excluída e dados apagados.');
      logout('/');
    } catch (e) {
      toast.error(e?.response?.data?.error || 'Não foi possível excluir a conta.');
    } finally {
      setExcluindo(false);
    }
  };

  return (
    <div className="bg-card rounded-xl border border-border shadow-sm p-6 mb-5">
      <div className="flex items-center gap-2 mb-1">
        <ShieldAlert className="w-4 h-4 text-primary" />
        <h3 className="text-sm font-semibold text-foreground">Privacidade e dados</h3>
      </div>
      <p className="text-xs text-muted-foreground mb-4">
        Direitos previstos na LGPD sobre os dados da sua empresa.
      </p>

      <div className="space-y-4">
        <div>
          <Button
            onClick={exportar}
            disabled={exportando}
            variant="outline"
            className="h-11 gap-2"
          >
            {exportando ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
            {exportando ? 'Gerando arquivo...' : 'Exportar meus dados'}
          </Button>
          <p className="text-[11px] text-muted-foreground mt-1">
            Gera um arquivo JSON com clientes, veículos, processos, documentos, cobranças, orçamentos e
            agendamentos apenas da sua empresa.
          </p>
        </div>

        {podeExcluir && (
          <div className="border-t border-border pt-4">
            <Button
              onClick={() => setConfirmando(true)}
              variant="outline"
              className="h-11 gap-2 text-destructive hover:text-destructive"
            >
              <Trash2 className="w-4 h-4" /> Excluir minha conta
            </Button>
            <p className="text-[11px] text-muted-foreground mt-1">
              Disponível apenas para o dono da empresa. Funcionários não veem esta opção.
            </p>
          </div>
        )}
      </div>

      <Dialog open={confirmando} onOpenChange={setConfirmando}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Excluir minha conta</DialogTitle>
            <DialogDescription>
              Esta ação cancela a assinatura e apaga os dados da empresa. Não é possível desfazer.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 text-sm">
            <div>
              <p className="font-medium text-foreground">O que será apagado</p>
              <ul className="mt-1 list-disc pl-5 text-muted-foreground">
                <li>clientes, veículos e processos;</li>
                <li>documentos, orçamentos e agendamentos;</li>
                <li>leads, modelos de mensagem e campanhas;</li>
                <li>configurações da empresa e do WhatsApp.</li>
              </ul>
            </div>
            <div>
              <p className="font-medium text-foreground">O que será mantido por obrigação legal</p>
              <ul className="mt-1 list-disc pl-5 text-muted-foreground">
                <li>registros de cobrança e fiscais por 5 anos;</li>
                <li>logs de auditoria e segurança por 6 meses.</li>
              </ul>
            </div>
            <div>
              <Label htmlFor="confirmar-exclusao">
                Digite {PALAVRA} para confirmar
              </Label>
              <Input
                id="confirmar-exclusao"
                className="mt-1 h-11"
                value={palavra}
                onChange={(e) => setPalavra(e.target.value)}
                placeholder={PALAVRA}
                autoComplete="off"
              />
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-2">
            <Button variant="outline" className="h-11" onClick={() => setConfirmando(false)}>
              Cancelar
            </Button>
            <Button
              className="h-11 gap-2"
              variant="destructive"
              onClick={excluir}
              disabled={excluindo || palavra.trim().toUpperCase() !== PALAVRA}
            >
              {excluindo ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
              {excluindo ? 'Excluindo...' : 'Excluir definitivamente'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}