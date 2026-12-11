import { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useAuth } from '@/lib/AuthContext';
import { Button } from '@/components/ui/button';
import { CreditCard, Loader2, Percent } from 'lucide-react';
import { PLANOS, OFERTA, formatarPreco } from '@/lib/planos-config';
import { toast } from 'sonner';

const ROTULO_STATUS = {
  active: 'Ativa',
  trialing: 'Em teste',
  past_due: 'Pagamento pendente',
  unpaid: 'Não paga',
  canceled: 'Cancelada',
  incomplete: 'Incompleta',
  incomplete_expired: 'Expirada',
};

const COR_STATUS = {
  active: 'text-success',
  trialing: 'text-primary',
  past_due: 'text-warning',
  unpaid: 'text-destructive',
  canceled: 'text-destructive',
};

const dataBR = (iso) => new Date(iso).toLocaleDateString('pt-BR');

function mesesRestantes(iso) {
  if (!iso) return 0;
  const dias = (new Date(iso).getTime() - Date.now()) / 86400000;
  if (dias <= 0) return 0;
  return Math.max(1, Math.round(dias / 30));
}

function descontoValido(registro) {
  if (!registro || !registro.feedback_beta_enviado || registro.desconto_utilizado) return false;
  if (Number(registro.desconto_percentual || 0) <= 0) return false;
  const prazo = registro.desconto_prazo_resgate || registro.desconto_valido_ate;
  return !!prazo && new Date(prazo) > new Date();
}

export default function AssinaturaCard() {
  const { user } = useAuth();
  const [registro, setRegistro] = useState(null);
  const [carregando, setCarregando] = useState(true);
  const [abrindo, setAbrindo] = useState(false);
  const [assinandoPlano, setAssinandoPlano] = useState(null);

  useEffect(() => {
    if (!user?.id) return;
    const empresaId = user.empresa_id || user.id;
    base44.entities.PlanoEmpresa.filter({ empresa_id: empresaId })
      .then((lista) => setRegistro(lista?.[0] || null))
      .catch(() => setRegistro(null))
      .finally(() => setCarregando(false));
  }, [user?.id]);

  const abrirPortal = async () => {
    const isFramed = window.self !== window.top;
    const aba = isFramed ? window.open('', '_blank') : null;
    if (isFramed && !aba) {
      toast.error('Permita pop-ups para abrir o portal de cobrança.');
      return;
    }
    if (aba) aba.opener = null;
    setAbrindo(true);
    try {
      const res = await base44.functions.invoke('stripePortal', {});
      const url = res.data?.url;
      if (!url) throw new Error('sem url');
      if (aba) aba.location.replace(url);
      else window.location.assign(url);
    } catch (e) {
      aba?.close();
      toast.error(e?.response?.data?.error || 'Não foi possível abrir o portal de cobrança.');
    } finally {
      setAbrindo(false);
    }
  };

  const assinar = async (planoId) => {
    const isFramed = window.self !== window.top;
    const aba = isFramed ? window.open('', '_blank') : null;
    if (isFramed && !aba) {
      toast.error('Permita pop-ups para continuar para o pagamento.');
      return;
    }
    if (aba) aba.opener = null;
    setAssinandoPlano(planoId);
    try {
      const res = await base44.functions.invoke('stripeCheckout', { plano: planoId });
      const url = res.data?.url;
      if (!url) throw new Error('sem url');
      if (aba) aba.location.replace(url);
      else window.location.assign(url);
    } catch (e) {
      aba?.close();
      toast.error(e?.response?.data?.error || 'Não foi possível iniciar o pagamento.');
    } finally {
      setAssinandoPlano(null);
    }
  };

  const assinatura = registro?.stripe_subscription_id;
  const plano = PLANOS.find((p) => p.id === registro?.plano);
  const meses = mesesRestantes(registro?.desconto_fim);
  const temDesconto = descontoValido(registro);

  return (
    <div className="bg-card rounded-xl border border-border shadow-sm p-6 mb-5">
      <div className="flex items-center gap-2 mb-4">
        <CreditCard className="w-4 h-4 text-primary" />
        <h3 className="text-sm font-semibold text-foreground">Assinatura</h3>
      </div>

      {carregando ? (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="w-4 h-4 animate-spin" /> Carregando assinatura...
        </div>
      ) : !assinatura ? (
        <div>
          <p className="text-sm text-muted-foreground mb-4">
            {registro?.trial_ativo
              ? 'Você está no período de teste. Escolha um plano para continuar usando a plataforma.'
              : 'Nenhuma assinatura ativa. Escolha um plano para continuar usando a plataforma.'}
          </p>
          <div className="grid sm:grid-cols-3 gap-3">
            {PLANOS.map((p) => {
              const comDesconto = p.id === 'premium' && temDesconto;
              const preco = comDesconto ? p.preco * (1 - OFERTA.descontoPercentual / 100) : p.preco;
              const assinando = assinandoPlano === p.id;
              return (
                <div key={p.id} className="rounded-lg border border-border p-4 flex flex-col">
                  <p className="text-sm font-semibold text-foreground">{p.nome}</p>
                  <p className="text-lg font-bold text-foreground mt-1">
                    {formatarPreco(preco)}
                    <span className="text-xs font-normal text-muted-foreground">/mês</span>
                  </p>
                  {comDesconto && (
                    <p className="text-[11px] text-success mt-0.5">
                      {OFERTA.descontoPercentual}% por {OFERTA.descontoMeses} meses, depois {formatarPreco(p.preco)}/mês
                    </p>
                  )}
                  <p className="text-[11px] text-muted-foreground mt-1 mb-3 flex-1">{p.desc}</p>
                  <Button
                    size="sm"
                    onClick={() => assinar(p.id)}
                    disabled={assinandoPlano !== null || abrindo}
                    className="w-full gap-2"
                  >
                    {assinando && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    {assinando ? 'Abrindo...' : 'Assinar'}
                  </Button>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <>
          <dl className="grid sm:grid-cols-3 gap-4 mb-5">
            <div>
              <dt className="text-[11px] uppercase tracking-wide text-muted-foreground">Plano atual</dt>
              <dd className="text-sm font-semibold text-foreground mt-0.5">
                {plano ? `${plano.nome} · ${formatarPreco(plano.preco)}/mês` : '—'}
              </dd>
              <dd className={`text-[11px] font-medium mt-0.5 ${COR_STATUS[registro.status_assinatura] || 'text-muted-foreground'}`}>
                {ROTULO_STATUS[registro.status_assinatura] || registro.status_assinatura || '—'}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] uppercase tracking-wide text-muted-foreground">Próxima cobrança</dt>
              <dd className="text-sm font-semibold text-foreground mt-0.5">
                {registro.periodo_atual_fim ? dataBR(registro.periodo_atual_fim) : '—'}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] uppercase tracking-wide text-muted-foreground">Desconto</dt>
              <dd className="text-sm font-semibold text-foreground mt-0.5 flex items-center gap-1">
                {meses > 0 ? (
                  <>
                    <Percent className="w-3.5 h-3.5 text-success" /> {meses} {meses === 1 ? 'mês restante' : 'meses restantes'}
                  </>
                ) : (
                  'Sem desconto'
                )}
              </dd>
              {meses > 0 && registro.desconto_fim && (
                <dd className="text-[11px] text-muted-foreground mt-0.5">até {dataBR(registro.desconto_fim)}</dd>
              )}
            </div>
          </dl>

          <Button onClick={abrirPortal} disabled={abrindo} variant="outline" className="gap-2">
            {abrindo ? <Loader2 className="w-4 h-4 animate-spin" /> : <CreditCard className="w-4 h-4" />}
            {abrindo ? 'Abrindo...' : 'Gerenciar assinatura'}
          </Button>
          <p className="text-[11px] text-muted-foreground mt-2">
            Trocar cartão, cancelar e ver faturas pelo portal do Stripe.
          </p>
        </>
      )}

      {!carregando && !assinatura && registro?.plano_teste_liberado === true && (
        <button
          type="button"
          onClick={() => assinar('teste')}
          disabled={assinandoPlano !== null || abrindo}
          className="mt-4 text-[11px] text-muted-foreground underline underline-offset-2 hover:text-foreground disabled:opacity-50"
        >
          {assinandoPlano === 'teste' ? 'Abrindo...' : 'Assinar teste interno (R$ 1,00)'}
        </button>
      )}
    </div>
  );
}