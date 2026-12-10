import { Briefcase, LayoutGrid, Handshake } from 'lucide-react';

const cards = [
  {
    icon: Briefcase,
    title: 'Criado por quem viveu o balcão',
    text: 'O DespachanteWebrex foi criado por quem trabalhou dois anos como despachante.',
  },
  {
    icon: LayoutGrid,
    title: 'Feito para o dia a dia',
    text: 'Processos, clientes, financeiro e portal do cliente reunidos em um só lugar.',
  },
  {
    icon: Handshake,
    title: 'Acesso antecipado com suporte direto',
    text: 'A entrada é feita mediante aprovação, com suporte direto com o fundador.',
  },
];

export default function TestimonialsSection() {
  return (
    <section className="py-28 bg-[#050d1a]">
      <div className="max-w-7xl mx-auto px-6">
        <div className="text-center mb-20">
          <span className="text-red-500 font-bold text-xs uppercase tracking-[0.25em]">Por que o DespachanteWebrex</span>
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-black text-white mt-3 mb-5 leading-tight">
            Feito por quem viveu o balcão do despachante
          </h2>
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          {cards.map((c) => (
            <div key={c.title} className="bg-[#0d1b2e] border border-white/5 p-6 sm:p-8 hover:border-red-500/20 transition-colors duration-300">
              <div className="w-10 h-10 bg-red-600/20 border border-red-600/30 flex items-center justify-center mb-6">
                <c.icon className="h-5 w-5 text-red-300" />
              </div>
              <h3 className="font-bold text-white text-base mb-3">{c.title}</h3>
              <p className="text-slate-400 leading-relaxed text-sm">{c.text}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}