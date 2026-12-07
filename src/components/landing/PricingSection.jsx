import { Button } from '@/components/ui/button';
import { Check, Sparkles, Zap, Crown } from 'lucide-react';
import { PLANOS, precoPlano, TEXTO_OFERTA_RESUMO, TEXTO_PREMIUM_COM_DESCONTO, REGRAS_OFERTA } from '@/lib/planos-config';

const ICONES = { start: Zap, pro: Sparkles, premium: Crown };

const irParaInscricao = () => {
  document.getElementById('inscricao-beta')?.scrollIntoView({ behavior: 'smooth' });
};

export default function PricingSection() {
  return (
    <section id="planos" className="py-28 bg-[#07111f]">
      <div className="max-w-7xl mx-auto px-6">
        <div className="text-center mb-16">
          <span className="text-highlight font-bold text-xs uppercase tracking-[0.25em]">Planos</span>
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-black text-white mt-3 mb-5 leading-tight">
            Planos e valores
          </h2>
          <p className="text-slate-400 text-base sm:text-lg max-w-2xl mx-auto leading-relaxed">{TEXTO_OFERTA_RESUMO}</p>
        </div>

        <div className="grid md:grid-cols-3 gap-6 items-start">
          {PLANOS.map((p) => {
            const Icon = ICONES[p.id];
            const destaque = p.id === 'premium';
            return (
              <div
                key={p.id}
                className={`relative rounded-2xl p-8 border ${destaque ? 'bg-[#0d1b2e] border-highlight/50' : 'bg-[#0a1525] border-white/10'}`}
              >
                <div className="w-12 h-12 rounded-xl flex items-center justify-center mb-5 bg-white/5">
                  <Icon className="w-6 h-6 text-highlight" />
                </div>
                <h3 className="text-xl font-black mb-1 uppercase tracking-wider text-white">{p.nome}</h3>
                <p className="text-sm mb-6 text-slate-400">{p.desc}</p>
                <div className="flex items-baseline gap-1 mb-2">
                  <span className="text-4xl font-black text-white">{precoPlano(p.id)}</span>
                  <span className="text-sm text-slate-400">/mês</span>
                </div>
                <p className="text-xs text-slate-500 mb-6 min-h-[2rem]">
                  {destaque ? `Com o desconto do acesso antecipado: ${TEXTO_PREMIUM_COM_DESCONTO}.` : 'Sem desconto de acesso antecipado.'}
                </p>
                <ul className="space-y-3 mb-8">
                  {p.recursos.map((f) => (
                    <li key={f} className="flex items-center gap-3">
                      <Check className="h-4 w-4 flex-shrink-0 text-cyan-400" />
                      <span className="text-sm text-slate-300">{f}</span>
                    </li>
                  ))}
                </ul>
                <Button
                  className="w-full h-11 font-bold rounded-xl uppercase tracking-widest text-xs bg-white/10 hover:bg-white/15 text-white border border-white/10"
                  onClick={irParaInscricao}
                >
                  Participar do acesso antecipado
                </Button>
              </div>
            );
          })}
        </div>

        <div className="max-w-3xl mx-auto mt-12 text-sm text-slate-500 space-y-1.5">
          <p className="font-semibold text-slate-400">Condições da oferta de acesso antecipado</p>
          {REGRAS_OFERTA.map((r) => <p key={r}>{r}</p>)}
        </div>
      </div>
    </section>
  );
}