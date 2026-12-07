import { useState } from 'react';
import { ChevronDown, Plus, Minus } from 'lucide-react';
import { PLANOS, OFERTA, REGRAS_OFERTA, precoPlano } from '@/lib/planos-config';

const faqs = [
  {
    q: 'Preciso de cartão de crédito para testar?',
    a: `Não. Quem é aprovado no acesso antecipado ganha ${OFERTA.trialDias} dias grátis do plano Premium, sem cartão de crédito. A cobrança só começa quando você escolhe um plano.`,
  },
  {
    q: 'Quanto custam os planos?',
    a: PLANOS.map((p) => `${p.nome}: ${precoPlano(p.id)}/mês`).join('. ') + '.',
  },
  {
    q: 'Como funciona o desconto de acesso antecipado?',
    a: REGRAS_OFERTA.slice(1).join(' '),
  },
  {
    q: 'Posso importar meus dados de planilhas?',
    a: 'Sim. É possível importar clientes e processos por arquivo CSV.',
  },
  {
    q: 'O sistema funciona em dispositivos móveis?',
    a: 'Sim! O DespachanteWebrex é totalmente responsivo e funciona perfeitamente em celulares e tablets, sem precisar instalar nada.',
  },
  {
    q: 'Posso cancelar a qualquer momento?',
    a: 'Sim, sem fidelidade ou multa. Para cancelar, fale com a nossa equipe pela página de Contato.',
  },
  {
    q: 'Os dados são seguros?',
    a: 'Cada escritório acessa somente os próprios dados, com regras de acesso aplicadas no servidor. Não vendemos seus dados a terceiros.',
  },
];

export default function FaqSection() {
  const [open, setOpen] = useState(null);

  return (
    <section id="faq" className="py-28 bg-[#07111f]">
      <div className="max-w-3xl mx-auto px-6">
        <div className="text-center mb-16">
          <span className="text-red-500 font-bold text-xs uppercase tracking-[0.25em]">FAQ</span>
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-black text-white mt-3 mb-5 leading-tight">Dúvidas frequentes</h2>
        </div>

        <div className="space-y-0 border border-white/8">
          {faqs.map((f, i) => (
            <div key={i} className={`border-b border-white/8 last:border-b-0 ${open === i ? 'bg-[#0d1b2e]' : ''} transition-colors`}>
              <button
                className="w-full flex items-center justify-between px-4 sm:px-6 py-4 sm:py-5 text-left group"
                onClick={() => setOpen(open === i ? null : i)}
              >
                <span className={`font-semibold text-xs sm:text-sm transition-colors pr-2 ${open === i ? 'text-white' : 'text-slate-300 group-hover:text-white'}`}>{f.q}</span>
                <span className={`flex-shrink-0 ml-4 w-6 h-6 flex items-center justify-center border transition-colors ${open === i ? 'border-red-500 text-red-500' : 'border-white/15 text-slate-500'}`}>
                  {open === i ? <Minus className="h-3 w-3" /> : <Plus className="h-3 w-3" />}
                </span>
              </button>
              {open === i && (
                <div className="px-6 pb-5">
                  <p className="text-slate-400 text-xs sm:text-sm leading-relaxed">{f.a}</p>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}