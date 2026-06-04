import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Check } from 'lucide-react';

const plans = [
  {
    name: 'Starter',
    price: 'R$ 97',
    period: '/mês',
    desc: 'Ideal para despachantes autônomos',
    features: ['Até 50 processos/mês', '1 usuário', 'Clientes ilimitados', 'Controle financeiro', 'Suporte por e-mail'],
    cta: 'Começar Grátis',
    highlighted: false,
  },
  {
    name: 'Profissional',
    price: 'R$ 197',
    period: '/mês',
    desc: 'Para escritórios em crescimento',
    features: ['Processos ilimitados', '3 usuários', 'Todos os módulos', 'Relatórios avançados', 'IA para clientes', 'Suporte prioritário'],
    cta: 'Começar Grátis',
    highlighted: true,
    badge: 'Mais popular',
  },
  {
    name: 'Enterprise',
    price: 'R$ 397',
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
    <section id="planos" className="py-24 bg-white">
      <div className="max-w-7xl mx-auto px-6">
        <div className="text-center mb-16">
          <span className="text-orange-500 font-semibold text-sm uppercase tracking-widest">Planos</span>
          <h2 className="text-4xl font-bold text-[#0f1e3d] mt-2 mb-4">
            Investimento que se paga rápido
          </h2>
          <p className="text-slate-500 text-lg max-w-2xl mx-auto">
            14 dias grátis em todos os planos. Sem cartão de crédito para começar.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-8 items-start">
          {plans.map((p, i) => (
            <div
              key={i}
              className={`rounded-2xl p-8 border transition-all duration-300 ${
                p.highlighted
                  ? 'bg-[#0f1e3d] border-[#0f1e3d] shadow-2xl scale-105'
                  : 'bg-white border-gray-200 hover:shadow-lg hover:border-orange-200'
              }`}
            >
              {p.badge && (
                <div className="inline-block bg-orange-500 text-white text-xs font-bold px-3 py-1 rounded-full mb-4">
                  {p.badge}
                </div>
              )}
              <h3 className={`text-xl font-bold mb-1 ${p.highlighted ? 'text-white' : 'text-[#0f1e3d]'}`}>{p.name}</h3>
              <p className={`text-sm mb-5 ${p.highlighted ? 'text-slate-400' : 'text-slate-500'}`}>{p.desc}</p>
              <div className="flex items-baseline gap-1 mb-7">
                <span className={`text-4xl font-black ${p.highlighted ? 'text-white' : 'text-[#0f1e3d]'}`}>{p.price}</span>
                <span className={`text-sm ${p.highlighted ? 'text-slate-400' : 'text-slate-500'}`}>{p.period}</span>
              </div>
              <ul className="space-y-3 mb-8">
                {p.features.map((f, j) => (
                  <li key={j} className="flex items-center gap-3">
                    <Check className={`h-4 w-4 flex-shrink-0 ${p.highlighted ? 'text-orange-400' : 'text-orange-500'}`} />
                    <span className={`text-sm ${p.highlighted ? 'text-slate-300' : 'text-slate-600'}`}>{f}</span>
                  </li>
                ))}
              </ul>
              <Button
                className={`w-full h-11 font-semibold rounded-xl ${
                  p.highlighted
                    ? 'bg-orange-500 hover:bg-orange-600 text-white'
                    : 'bg-[#0f1e3d] hover:bg-[#1a2f5c] text-white'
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