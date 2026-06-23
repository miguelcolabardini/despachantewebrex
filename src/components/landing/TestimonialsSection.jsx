import { Star } from 'lucide-react';

const testimonials = [
  {
    name: 'Ricardo Almeida',
    role: 'Despachante Autônomo — SP',
    avatar: 'RA',
    text: 'O DespachanteWebrex transformou meu escritório. Antes eu perdia processos no papel, hoje tudo está organizado e meus clientes adoram receber atualizações em tempo real.',
    stars: 5,
  },
  {
    name: 'Fernanda Costa',
    role: 'Diretora — Costa Despachante',
    avatar: 'FC',
    text: 'Gerencio uma equipe de 5 despachantes e o sistema nos ajuda a manter tudo sob controle. O módulo financeiro sozinho já pagou o investimento no primeiro mês.',
    stars: 5,
  },
  {
    name: 'Marcos Oliveira',
    role: 'Proprietário — Oliveira & Associados',
    avatar: 'MO',
    text: 'Reduzi em 70% o tempo que perdia com planilhas. A consulta de veículos com IA é incrível, me economiza horas toda semana.',
    stars: 5,
  },
];

export default function TestimonialsSection() {
  return (
    <section className="py-28 bg-[#050d1a]">
      <div className="max-w-7xl mx-auto px-6">
        <div className="text-center mb-20">
          <span className="text-red-500 font-bold text-xs uppercase tracking-[0.25em]">Depoimentos</span>
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-black text-white mt-3 mb-5 leading-tight">
            Despachantes que já transformaram seus negócios
          </h2>
          <p className="text-slate-400 text-base sm:text-lg">Seja um dos nossos clientes a modernizar seu despachante</p>
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          {testimonials.map((t, i) => (
            <div key={i} className="bg-[#0d1b2e] border border-white/5 p-6 sm:p-8 hover:border-red-500/20 transition-colors duration-300">
              <div className="flex gap-1 mb-6">
                {Array.from({ length: t.stars }).map((_, j) => (
                  <Star key={j} className="h-3.5 w-3.5 text-red-400 fill-red-400" />
                ))}
              </div>
              <p className="text-slate-300 leading-relaxed mb-8 text-sm">"{t.text}"</p>
              <div className="flex items-center gap-3 pt-6 border-t border-white/5">
                <div className="w-10 h-10 bg-red-600/20 border border-red-600/30 flex items-center justify-center text-red-300 text-xs font-black">
                  {t.avatar}
                </div>
                <div>
                  <p className="font-bold text-white text-sm">{t.name}</p>
                  <p className="text-xs text-slate-500">{t.role}</p>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Stats */}
        <div className="mt-20 grid grid-cols-2 md:grid-cols-4 gap-0 border border-white/5">
          {[
            { val: '500+', label: 'Escritórios ativos' },
            { val: '98%', label: 'Satisfação dos clientes' },
            { val: '40h', label: 'Economizadas por mês' },
            { val: '24/7', label: 'Suporte disponível' },
          ].map((s, i) => (
            <div key={i} className={`text-center py-8 md:py-10 px-4 md:px-6 border-white/5 ${i < 3 ? 'md:border-r' : ''} ${i % 2 === 0 ? 'border-r' : ''} ${i < 2 ? 'border-b md:border-b-0' : ''}`}>
              <p className="text-4xl font-black text-red-500 mb-2">{s.val}</p>
              <p className="text-xs text-slate-500 uppercase tracking-widest font-semibold">{s.label}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}