import { ShieldAlert, LogOut } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { base44 } from '@/api/base44Client';
import MarcaWebrex from '@/components/shared/MarcaWebrex';

// Exibida a quem foi desligado da empresa (empresa_id com prefixo "desligado:").
// Nenhuma página do app é liberada — só a saída da conta.
export default function AcessoEncerrado() {
  return (
    <div className="fixed inset-0 flex items-center justify-center bg-background px-6">
      <div className="w-full max-w-md text-center space-y-6">
        <MarcaWebrex altura="h-10" />

        <div className="mx-auto w-14 h-14 rounded-full bg-muted flex items-center justify-center">
          <ShieldAlert className="w-7 h-7 text-muted-foreground" />
        </div>

        <div className="space-y-2">
          <h1 className="text-xl font-bold font-heading text-foreground">
            Seu acesso a esta empresa foi encerrado
          </h1>
          <p className="text-sm text-muted-foreground">
            Seu vínculo com a empresa foi encerrado por um administrador e você não tem mais acesso
            aos dados dela. Se isso foi um engano, fale com o responsável pela empresa.
          </p>
        </div>

        <Button className="w-full" onClick={() => base44.auth.logout('/')}>
          <LogOut className="w-4 h-4 mr-2" /> Sair
        </Button>
      </div>
    </div>
  );
}