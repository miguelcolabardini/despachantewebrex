import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Check, Sparkles, Zap, Crown } from 'lucide-react';

const plans = [
  {
    name: 'Start',
    price: 'R$ 55,99',
    period: '/mês',
    desc: 'Para despachantes iniciantes',
    icon: Zap,
    features: [
      'Até 30 processos ativos',
      '1 usuário',
      'Clientes e veículos ilimitados',
      'Gestão documental',
      'Financeiro básico',
      'Portal do cliente',
      'WhatsApp manual',
      'Relatórios básicos',
    ],
    notIncluded: ['IA Operacional', 'Assinatura eletrônica', 'Integrações', 'Automações'],
    cta: 'Começar Grátis',
    highlighted: false,
    color: 'blue',
  },
  {
    name: 'Pro',
    price: 'R$ 99,99',
    period: '/mês',
    desc: 'Para despachantes em crescimento',
    icon: Sparkles,
    features: [
      'Tudo do Start',
      'Até 100 processos ativos',
      '5 usuários',
      'Assinatura eletrônica',
      'Financeiro avançado',
      '300 créditos IA/mês',
      'IA: mensagens, follow-up, resumos',
      'Relatórios avançados',
    ],
    notIncluded: [],
    cta: 'Começar Grátis',
    highlighted: true,
    badge: 'Mais popular',
    color: 'cyan',
  },
  {
    name: 'Premium',
    price: 'R$ 220,00',
    period: '/mês',
    desc: 'Para escritórios profissionais',
    icon: Crown,
    features: [
      'Tudo do Pro',
      'Processos ilimitados',
      'Usuários ilimitados',
      '2.000 créditos IA/mês',
      'IA avançada + insights',
      'Integrações (Google, Airtable, OneDrive)',
      'Automações ilimitadas',
      'Relatórios executivos',
    ],
    notIncluded: [],
    cta: 'Falar com Vendas',
    highlighted: false,
    color: 'purple',
  },
];

export default function PricingSection() {
  const navigate = useNavigate();

  return (
    <section id="planos" className="py-28 bg-[#07111f]">
      <div className="max-w-7xl mx-auto px-6">
        <div className="text-center mb-20">
          <span className="text-highlight font-bold text-xs uppercase tracking-[0.25em]">Planos</span>
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-black text-white mt-3 mb-5 leading-tight">
            Investimento que se paga rápido
          </h2>
          <p className="text-slate-400 text-base sm:text-lg max-w-2xl mx-auto leading-relaxed">
            14 dias grátis em todos os planos. Sem cartão de crédito para começar.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-6 items-start">
          {plans.map((p, i) => {
            const Icon = p.icon;
            return (
              <div
                key={i}
                className={`relative rounded-2xl p-8 border transition-all duration-300 ${
                  p.highlighted
                    ? 'bg-gradient-to-b from-[#0d1b2e] to-[#0a1525] border-highlight/50 shadow-2xl shadow-cyan-900/20 md:scale-105'
                    : 'bg-[#0a1525] border-white/8 hover:border-white/15'
                }`}
              >
                {p.badge && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-gradient-to-r from-primary to-highlight text-white text-[10px] font-black px-4 py-1 uppercase tracking-widest rounded-full">
                    {p.badge}
                  </div>
                )}

                <div className={`w-12 h-12 rounded-xl flex items-center justify-center mb-5 ${
                  p.color === 'blue' ? 'bg-blue-500/10' :
                  p.color === 'cyan' ? 'bg-cyan-500/10' :
                  'bg-purple-500/10'
                }`}>
                  <Icon className={`w-6 h-6 ${
                    p.color === 'blue' ? 'text-blue-400' :
                    p.color === 'cyan' ? 'text-cyan-400' :
                    'text-purple-400'
                  }`} />
                </div>

                <h3 className={`text-xl font-black mb-1 uppercase tracking-wider ${p.highlighted ? 'text-white' : 'text-slate-300'}`}>{p.name}</h3>
                <p className={`text-sm mb-6 ${p.highlighted ? 'text-slate-400' : 'text-slate-500'}`}>{p.desc}</p>
                <div className="flex items-baseline gap-1 mb-8">
                  <span className={`text-5xl font-black ${p.highlighted ? 'text-white' : 'text-slate-200'}`}>{p.price}</span>
                  <span className={`text-sm ${p.highlighted ? 'text-slate-400' : 'text-slate-500'}`}>{p.period}</span>
                </div>
                <ul className="space-y-3 mb-6">
                  {p.features.map((f, j) => (
                    <li key={j} className="flex items-center gap-3">
                      <Check className={`h-4 w-4 flex-shrink-0 ${p.highlighted ? 'text-cyan-400' : 'text-cyan-500/70'}`} />
                      <span className={`text-sm ${p.highlighted ? 'text-slate-300' : 'text-slate-500'}`}>{f}</span>
                    </li>
                  ))}
                </ul>
                {p.notIncluded.length > 0 && (
                  <ul className="space-y-2 mb-8 pt-4 border-t border-white/5">
                    {p.notIncluded.map((f, j) => (
                      <li key={j} className="flex items-center gap-3 opacity-50">
                        <span className="h-4 w-4 flex-shrink-0 flex items-center justify-center text-slate-500 text-lg">—</span>
                        <span className="text-sm text-slate-500 line-through">{f}</span>
                      </li>
                    ))}
                  </ul>
                )}
                <Button
                  className={`w-full h-11 font-bold rounded-xl uppercase tracking-widest text-xs transition-all ${
                    p.highlighted
                      ? 'bg-gradient-to-r from-primary to-highlight hover:opacity-90 text-white shadow-lg'
                      : 'bg-white/8 hover:bg-white/12 text-white border border-white/10'
                  }`}
                  onClick={() => navigate('/app')}
                >
                  {p.cta}
                </Button>
              </div>
            );
          })}
        </div>

        <p className="text-center text-slate-500 text-sm mt-12">
          Todos os planos incluem suporte por e-mail. Créditos de IA renovam mensalmente.
        </p>
      </div>
    </section>
  );
}