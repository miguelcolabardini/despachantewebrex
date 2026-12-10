import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Clock } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { useAuth } from '@/lib/AuthContext';
import TrialExpiredScreen from '@/components/TrialExpiredScreen';
import FeedbackDialog from '@/components/FeedbackDialog';
import { OFERTA } from '@/lib/planos-config';

export default function TrialGuard({ children }) {
  const { user } = useAuth();
  const [status, setStatus] = useState(null);
  const [feedbackAberto, setFeedbackAberto] = useState(false);
  const [params] = useSearchParams();
  // Voltando do checkout: mostra a confirmação do pagamento mesmo se o acesso
  // ainda não foi liberado pelo webhook.
  const confirmandoPagamento = params.get('checkout') === 'sucesso';

  const carregar = () => base44.functions.invoke('verificarStatusTrial', {})
    .then((res) => setStatus(res.data || {}))
    .catch(() => setStatus({}));

  useEffect(() => {
    if (!user?.empresa_id) return;
    carregar();
  }, [user?.empresa_id]);

  if (status?.bloqueado && !confirmandoPagamento) {
    return <TrialExpiredScreen status={status} />;
  }

  const diasRestantes = status?.trial_ativo && status.trial_termina_em
    ? Math.max(0, Math.ceil((new Date(status.trial_termina_em).getTime() - Date.now()) / 86400000))
    : null;

  const prazo = diasRestantes > 1 ? `termina em ${diasRestantes} dias` : diasRestantes === 1 ? 'termina amanhã' : 'termina hoje';

  const banner = status?.trial_ativo ? (
    <div className="min-h-8 py-1 flex-shrink-0 bg-warning/95 text-warning-foreground flex flex-wrap items-center justify-center gap-x-3 gap-y-1 px-4 text-xs font-semibold">
      <span className="flex items-center gap-2">
        <Clock className="h-3.5 w-3.5" />
        Seu teste gratuito do Premium {prazo}.
        {status.feedback_enviado
          ? ` Feedback enviado: desconto de ${OFERTA.descontoPercentual}% no Premium liberado.`
          : ` Envie o feedback até o fim do teste para liberar ${OFERTA.descontoPercentual}% de desconto no Premium por ${OFERTA.descontoMeses} meses.`}
      </span>
      {!status.feedback_enviado && user?.id === user?.empresa_id && (
        <button className="underline underline-offset-2" onClick={() => setFeedbackAberto(true)}>Enviar feedback</button>
      )}
    </div>
  ) : null;

  return (
    <div className="flex flex-col h-screen overflow-hidden">
      {banner}
      <div className="flex-1 min-h-0">{children}</div>
      <FeedbackDialog
        open={feedbackAberto}
        onOpenChange={setFeedbackAberto}
        onEnviado={() => { setFeedbackAberto(false); carregar(); }}
      />
    </div>
  );
}