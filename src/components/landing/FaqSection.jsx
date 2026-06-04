import { useState } from 'react';
import { ChevronDown } from 'lucide-react';

const faqs = [
  {
    q: 'Preciso de cartão de crédito para testar?',
    a: 'Não! Você pode testar o DespachaFácil por 14 dias completamente grátis, sem precisar cadastrar nenhum método de pagamento.',
  },
  {
    q: 'Posso importar meus dados de planilhas?',
    a: 'Sim, oferecemos suporte para importação de clientes e processos via CSV. Nossa equipe também pode te ajudar na migração inicial.',
  },
  {
    q: 'O sistema funciona em dispositivos móveis?',
    a: 'Sim! O DespachaFácil é totalmente responsivo e funciona perfeitamente em celulares e tablets, sem precisar instalar nada.',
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
    <section id="faq" className="py-24 bg-white">
      <div className="max-w-3xl mx-auto px-6">
        <div className="text-center mb-16">
          <span className="text-orange-500 font-semibold text-sm uppercase tracking-widest">FAQ</span>
          <h2 className="text-4xl font-bold text-[#0f1e3d] mt-2 mb-4">Dúvidas frequentes</h2>
        </div>

        <div className="space-y-3">
          {faqs.map((f, i) => (
            <div
              key={i}
              className="border border-gray-200 rounded-xl overflow-hidden hover:border-orange-200 transition-colors"
            >
              <button
                className="w-full flex items-center justify-between px-6 py-4 text-left"
                onClick={() => setOpen(open === i ? null : i)}
              >
                <span className="font-medium text-[#0f1e3d]">{f.q}</span>
                <ChevronDown className={`h-5 w-5 text-slate-400 flex-shrink-0 transition-transform ${open === i ? 'rotate-180' : ''}`} />
              </button>
              {open === i && (
                <div className="px-6 pb-4">
                  <p className="text-slate-500 text-sm leading-relaxed">{f.a}</p>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}