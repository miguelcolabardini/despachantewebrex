import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { base44 } from '@/api/base44Client';
import { Mail, Zap, Sparkles, Crown, Check, Lock } from 'lucide-react';
import { PLANOS, precoPlano, TEXTO_PREMIUM_COM_DESCONTO } from '@/lib/planos-config';
import { EMPRESA } from '@/lib/empresa-legal';

const ICONES = { start: Zap, pro: Sparkles, premium: Crown };
const dataBR = (iso) => new Date(iso).toLocaleDateString('pt-BR');

export default function TrialExpiredScreen({ status = {} }) {
  const [assinando, setAssinando] = useState(null);
  const [erro, setErro] = useState('');
  const comDesconto = !!status.desconto_disponivel;

  const assinar = async (plano) => {
    setErro('');
    const isFramed = window.self !== window.top;
    const checkoutTab = isFramed ? window.open('', '_blank') : null;
    if (isFramed && !checkoutTab) {
      setErro('Permita pop-ups para continuar o pagamento.');
      return;
    }
    if (checkoutTab) checkoutTab.opener = null;
    setAssinando(plano);
    try {
      const res = await base44.functions.invoke('stripeCheckout', { plano });
      const url = res.data && res.data.url;
      if (!url) throw new Error('Não foi possível iniciar o pagamento.');
      if (checkoutTab) checkoutTab.location.replace(url);
      else window.location.assign(url);
    } catch (e) {
      if (checkoutTab) checkoutTab.close();
      setErro('Não foi possível iniciar o pagamento. Tente novamente em instantes.');
    } finally {
      setAssinando(null);
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col items-center justify-center px-6 py-12">
      <div className="max-w-5xl w-full">
        <div className="text-center mb-10">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-destructive/10 flex items-center justify-center mb-4">
            <Lock className="h-7 w-7 text-destructive" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold font-heading">Seu teste gratuito do Premium terminou</h1>
          <p className="text-muted-foreground text-sm mt-2 max-w-xl mx-auto">
            Escolha um dos planos abaixo para continuar usando a plataforma. Seus dados continuam guardados e seguros.
          </p>
          {comDesconto && status.desconto_prazo_resgate && (
            <p className="text-sm font-semibold text-success mt-3">
              Seu desconto de acesso antecipado no Premium está disponível até {dataBR(status.desconto_prazo_resgate)}.
            </p>
          )}
        </div>

        <div className="grid md:grid-cols-3 gap-4 mb-8">
          {PLANOS.map((p) => {
            const Icon = ICONES[p.id];
            const descontoAqui = comDesconto && p.id === 'premium';
            return (
              <div key={p.id} className="rounded-xl border border-border bg-card p-6 flex flex-col">
                <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center mb-4">
                  <Icon className="h-5 w-5 text-primary" />
                </div>
                <h2 className="font-bold text-lg">{p.nome}</h2>
                <p className="text-xs text-muted-foreground mb-4">{p.desc}</p>
                {descontoAqui ? (
                  <p className="text-base font-black mb-5">{TEXTO_PREMIUM_COM_DESCONTO}</p>
                ) : (
                  <div className="flex items-baseline gap-1 mb-5">
                    <span className="text-3xl font-black">{precoPlano(p.id)}</span>
                    <span className="text-xs text-muted-foreground">/mês</span>
                  </div>
                )}
                <ul className="space-y-2.5 mb-6 flex-1">
                  {p.recursos.map((f) => (
                    <li key={f} className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Check className="h-4 w-4 text-success flex-shrink-0" /> {f}
                    </li>
                  ))}
                </ul>
                <Button className="w-full" disabled={assinando !== null} onClick={() => assinar(p.id)}>
                  {assinando === p.id ? 'Abrindo pagamento...' : 'Assinar agora'}
                </Button>
              </div>
            );
          })}
        </div>

        {erro && <p className="text-sm text-destructive text-center mb-4">{erro}</p>}
        <div className="rounded-xl border border-border bg-card p-4 sm:p-5 text-center max-w-2xl mx-auto">
          <p className="text-sm text-muted-foreground">
            O pagamento é processado com segurança pelo Stripe. Qualquer dúvida, fale com a gente.
          </p>
          <Button asChild variant="outline" className="mt-4">
            <a href={`mailto:${EMPRESA.email}?subject=Assinatura`}>
              <Mail className="h-4 w-4 mr-2" /> Falar com a gente
            </a>
          </Button>
        </div>
      </div>
    </div>
  );
}