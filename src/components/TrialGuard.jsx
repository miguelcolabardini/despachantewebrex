import { useEffect, useState } from 'react';
import { Clock } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { useAuth } from '@/lib/AuthContext';
import TrialExpiredScreen from '@/components/TrialExpiredScreen';

export default function TrialGuard({ children }) {
  const { user } = useAuth();
  const [status, setStatus] = useState(null);

  useEffect(() => {
    if (!user?.empresa_id) return;
    let cancelled = false;
    base44.functions.invoke('verificarStatusTrial', {})
      .then((res) => { if (!cancelled) setStatus(res.data || {}); })
      .catch(() => { if (!cancelled) setStatus({}); });
    return () => { cancelled = true; };
  }, [user?.empresa_id]);

  if (status?.bloqueado) {
    return <TrialExpiredScreen />;
  }

  const diasRestantes = status?.trial_ativo && status.trial_termina_em
    ? Math.max(0, Math.ceil((new Date(status.trial_termina_em).getTime() - Date.now()) / 86400000))
    : null;

  const banner = status?.trial_ativo ? (
    <div className="h-8 flex-shrink-0 bg-warning/95 text-warning-foreground flex items-center justify-center gap-2 px-4 text-xs font-semibold">
      <Clock className="h-3.5 w-3.5" />
      {diasRestantes > 1
        ? `Seu trial Premium termina em ${diasRestantes} dias.`
        : diasRestantes === 1
          ? 'Seu trial Premium termina amanhã.'
          : 'Seu trial Premium termina hoje.'}
    </div>
  ) : null;

  return (
    <div className="flex flex-col h-screen overflow-hidden">
      {banner}
      <div className="flex-1 min-h-0">{children}</div>
    </div>
  );
}