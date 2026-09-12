import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import InfoPageLayout from '@/components/landing/InfoPageLayout';

export default function StatusSistema() {
  return (
    <InfoPageLayout title="Status do" highlight="Sistema">
      <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 px-6 py-5 flex items-center gap-4">
        <span className="relative flex h-3 w-3">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-60" />
          <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-400" />
        </span>
        <div>
          <p className="text-emerald-400 font-bold">Todos os sistemas operacionais</p>
          <p className="text-slate-500 text-sm">Plataforma, Portal do Cliente e notificações funcionando normalmente.</p>
        </div>
      </div>

      <p className="pt-4">
        Em caso de instabilidade, esta página será atualizada com o status do problema e a previsão de
        normalização.
      </p>
      <p>
        Se você perceber algum comportamento estranho ou indisponibilidade, nos avise pela página de Contato —
        isso ajuda a identificar e corrigir mais rápido.
      </p>
      <div className="pt-4">
        <Link to="/contato">
          <Button className="bg-red-600 hover:bg-red-700 text-white font-bold text-xs px-6 h-10 rounded-none tracking-widest uppercase">
            Reportar problema
          </Button>
        </Link>
      </div>
    </InfoPageLayout>
  );
}