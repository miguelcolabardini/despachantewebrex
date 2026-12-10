import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { CheckCircle2, Clock, Loader2 } from 'lucide-react';

const INTERVALO_MS = 3000;
const MAX_TENTATIVAS = 20;

export default function ConfirmandoPagamento() {
  const [estado, setEstado] = useState('confirmando');

  useEffect(() => {
    let cancelado = false;
    let timer = null;
    let tentativas = 0;

    const verificar = async () => {
      tentativas += 1;
      if (cancelado) return;
      try {
        const res = await base44.functions.invoke('verificarStatusTrial', {});
        if (cancelado) return;
        if (res.data?.assinatura_ativa) {
          setEstado('confirmado');
          timer = window.setTimeout(() => window.location.replace('/app'), 1200);
          return;
        }
      } catch {
        // segue tentando enquanto o Stripe confirma o pagamento
      }
      if (cancelado) return;
      if (tentativas >= MAX_TENTATIVAS) {
        setEstado('demorou');
        return;
      }
      timer = window.setTimeout(verificar, INTERVALO_MS);
    };

    verificar();
    return () => {
      cancelado = true;
      if (timer) window.clearTimeout(timer);
    };
  }, []);

  return (
    <div className="min-h-[70vh] flex items-center justify-center px-6">
      <div className="max-w-md w-full text-center">
        {estado === 'confirmando' && (
          <>
            <Loader2 className="w-10 h-10 mx-auto mb-4 text-primary animate-spin" />
            <h1 className="text-xl font-bold text-foreground">Confirmando seu pagamento</h1>
            <p className="text-sm text-muted-foreground mt-2">
              Estamos aguardando a confirmação do Stripe. Não feche esta página.
            </p>
          </>
        )}

        {estado === 'confirmado' && (
          <>
            <CheckCircle2 className="w-10 h-10 mx-auto mb-4 text-success" />
            <h1 className="text-xl font-bold text-foreground">Pagamento confirmado</h1>
            <p className="text-sm text-muted-foreground mt-2">Sua assinatura está ativa. Abrindo a plataforma...</p>
          </>
        )}

        {estado === 'demorou' && (
          <>
            <Clock className="w-10 h-10 mx-auto mb-4 text-warning" />
            <h1 className="text-xl font-bold text-foreground">A confirmação está demorando</h1>
            <p className="text-sm text-muted-foreground mt-2">
              O pagamento pode levar alguns minutos para ser processado. Você pode continuar usando a plataforma
              e conferir o status em Minha Conta.
            </p>
            <Button asChild className="mt-5">
              <Link to="/app/minha-conta">Ir para Minha Conta</Link>
            </Button>
          </>
        )}
      </div>
    </div>
  );
}