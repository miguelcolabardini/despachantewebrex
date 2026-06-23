import { useState } from 'react';
import { ChevronDown, Plus, Minus } from 'lucide-react';

const faqs = [
  {
    q: 'Preciso de cartão de crédito para testar?',
    a: 'Não! Você pode testar o DespachanteWebrex por 14 dias completamente grátis, sem precisar cadastrar nenhum método de pagamento.',
  },
  {
    q: 'Posso importar meus dados de planilhas?',
    a: 'Sim, oferecemos suporte para importação de clientes e processos via CSV. Nossa equipe também pode te ajudar na migração inicial.',
  },
  {
    q: 'O sistema funciona em dispositivos móveis?',
    a: 'Sim! O DespachanteWebrex é totalmente responsivo e funciona perfeitamente em celulares e tablets, sem precisar instalar nada.',
  },
  {
    q: 'Como funciona o agente de IA para clientes?',
    a: 'Você pode disponibilizar um link de chat para seus clientes. O agente responde automaticamente sobre status de processos e documentos pendentes, sem precisar da sua intervenção.',
  },
  {
    q: 'Posso cancelar a qualquer momento?',
    a: 'Sim, sem fidelidade ou multas. Você pode cancelar quando quiser pelo próprio painel. Seus dados ficam disponíveis por 30 dias após o cancelamento.',
  },
  {
    q: 'Os dados são seguros?',
    a: 'Absolutamente. Utilizamos criptografia de ponta a ponta, backups automáticos diários e servidores certificados. Seus dados nunca são compartilhados com terceiros.',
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