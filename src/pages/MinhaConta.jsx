import { useState } from 'react';
import { useAuth } from '@/lib/AuthContext';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import PageHeader from '@/components/shared/PageHeader';
import { User, Mail, Shield, LogOut, Save } from 'lucide-react';
import { toast } from 'sonner';
import { getPerfil, getPerfilLabel, getPerfilColor } from '@/utils/permissoes';
import BackupDados from '@/components/conta/BackupDados';
import ImportarCSV from '@/components/conta/ImportarCSV';
import AssinaturaCard from '@/components/conta/AssinaturaCard';
import PrivacidadeDados from '@/components/conta/PrivacidadeDados';

export default function MinhaConta() {
  const { user, logout } = useAuth();
  const [nome, setNome] = useState(user?.full_name || '');
  const [salvando, setSalvando] = useState(false);

  async function salvar() {
    setSalvando(true);
    try {
      await base44.auth.updateMe({ full_name: nome });
      toast.success('Dados atualizados!');
    } catch {
      toast.error('Erro ao salvar.');
    } finally {
      setSalvando(false);
    }
  }

  function handleLogout() {
    logout('/');
  }

  return (
    <div className="p-4 sm:p-6 max-w-2xl mx-auto w-full min-w-0">
      <PageHeader title="Minha Conta" subtitle="Seus dados de acesso e preferências" />

      <div className="bg-card rounded-xl border border-border shadow-sm p-6 mb-5">
        <div className="flex items-center gap-4 mb-6">
          <div className="w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center">
            <User className="w-7 h-7 text-primary" />
          </div>
          <div>
            <p className="text-sm font-semibold text-foreground">{user?.full_name || 'Usuário'}</p>
            <p className="text-xs text-muted-foreground flex items-center gap-1">
              <Mail className="w-3 h-3" /> {user?.email}
            </p>
            <span className={`inline-flex items-center gap-1 mt-1 text-[10px] px-2 py-0.5 rounded-full font-medium ${getPerfilColor(getPerfil(user))}`}>
              <Shield className="w-3 h-3" /> {getPerfilLabel(getPerfil(user))}
            </span>
          </div>
        </div>

        <div className="space-y-4">
          <div>
            <Label>Nome completo</Label>
            <Input value={nome} onChange={e => setNome(e.target.value)} className="mt-1" placeholder="Seu nome" />
          </div>
          <div>
            <Label>E-mail</Label>
            <Input value={user?.email || ''} disabled className="mt-1 bg-muted/50" />
            <p className="text-[11px] text-muted-foreground mt-1">O e-mail não pode ser alterado.</p>
          </div>
          <Button onClick={salvar} disabled={salvando} className="gap-2">
            <Save className="w-4 h-4" /> {salvando ? 'Salvando...' : 'Salvar alterações'}
          </Button>
        </div>
      </div>

      <AssinaturaCard />

      <BackupDados />

      <PrivacidadeDados />

      <ImportarCSV />

      <div className="bg-card rounded-xl border border-border shadow-sm p-5">
        <h3 className="text-sm font-semibold text-foreground mb-3">Sessão</h3>
        <Button variant="outline" onClick={handleLogout} className="gap-2 text-destructive hover:text-destructive">
          <LogOut className="w-4 h-4" /> Sair da conta
        </Button>
      </div>
    </div>
  );
}