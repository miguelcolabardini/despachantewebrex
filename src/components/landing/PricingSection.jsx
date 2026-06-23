import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Check } from 'lucide-react';

const plans = [
  {
    name: 'Comum',
    price: 'R$ 59,90',
    period: '/mês',
    desc: 'Ideal para despachantes autônomos',
    features: ['Até 50 processos/mês', '1 usuário', 'Clientes ilimitados', 'Controle financeiro', 'Suporte por e-mail'],
    cta: 'Começar Grátis',
    highlighted: false,
  },
  {
    name: 'Gold',
    price: 'R$ 189,90',
    period: '/mês',
    desc: 'Para escritórios em crescimento',
    features: ['Processos ilimitados', '3 usuários', 'Todos os módulos', 'Relatórios avançados', 'IA para clientes', 'Suporte prioritário'],
    cta: 'Começar Grátis',
    highlighted: true,
    badge: 'Mais popular',
  },
  {
    name: 'Plus',
    price: 'R$ 359,90',
    period: '/mês',
    desc: 'Para grandes escritórios',
    features: ['Processos ilimitados', 'Usuários ilimitados', 'API personalizada', 'Treinamento dedicado', 'SLA garantido', 'Gerente de conta'],
    cta: 'Falar com Vendas',
    highlighted: false,
  },
];

export default function PricingSection() {
  const navigate = useNavigate();

  return (
    <section id="planos" className="py-28 bg-[#07111f]">
      <div className="max-w-7xl mx-auto px-6">
        <div className="text-center mb-20">
          <span className="text-red-500 font-bold text-xs uppercase tracking-[0.25em]">Planos</span>
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-black text-white mt-3 mb-5 leading-tight">
            Investimento que se paga rápido
          </h2>
          <p className="text-slate-400 text-base sm:text-lg max-w-2xl mx-auto leading-relaxed">
            14 dias grátis em todos os planos. Sem cartão de crédito para começar.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-6 items-start">
          {plans.map((p, i) => (
            <div
              key={i}
              className={`relative rounded-none p-8 border transition-all duration-300 ${
                p.highlighted
                  ? 'bg-[#0d1b2e] border-red-600/50 shadow-2xl shadow-red-900/20 md:scale-105'
                  : 'bg-[#0a1525] border-white/8 hover:border-white/15'
              }`}
            >
              {p.badge && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-red-600 text-white text-[10px] font-black px-4 py-1 uppercase tracking-widest">
                  {p.badge}
                </div>
              )}
              <h3 className={`text-xl font-black mb-1 uppercase tracking-wider ${p.highlighted ? 'text-white' : 'text-slate-300'}`}>{p.name}</h3>
              <p className={`text-sm mb-6 ${p.highlighted ? 'text-slate-400' : 'text-slate-500'}`}>{p.desc}</p>
              <div className="flex items-baseline gap-1 mb-8">
                <span className={`text-5xl font-black ${p.highlighted ? 'text-white' : 'text-slate-200'}`}>{p.price}</span>
                <span className={`text-sm ${p.highlighted ? 'text-slate-400' : 'text-slate-500'}`}>{p.period}</span>
              </div>
              <ul className="space-y-3 mb-8">
                {p.features.map((f, j) => (
                  <li key={j} className="flex items-center gap-3">
                    <Check className={`h-3.5 w-3.5 flex-shrink-0 ${p.highlighted ? 'text-red-400' : 'text-red-500/70'}`} />
                    <span className={`text-sm ${p.highlighted ? 'text-slate-300' : 'text-slate-500'}`}>{f}</span>
                  </li>
                ))}
              </ul>
              <Button
                className={`w-full h-11 font-bold rounded-none uppercase tracking-widest text-xs ${
                  p.highlighted
                    ? 'bg-red-600 hover:bg-red-700 text-white'
                    : 'bg-white/8 hover:bg-white/12 text-white border border-white/10'
                }`}
                onClick={() => navigate('/app')}
              >
                {p.cta}
              </Button>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}