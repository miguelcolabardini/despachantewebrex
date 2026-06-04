import { Star } from 'lucide-react';

const testimonials = [
  {
    name: 'Ricardo Almeida',
    role: 'Despachante Autônomo — SP',
    avatar: 'RA',
    text: 'O DespachaFácil transformou meu escritório. Antes eu perdia processos no papel, hoje tudo está organizado e meus clientes adoram receber atualizações em tempo real.',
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
    <section className="py-24 bg-[#f8fafc]">
      <div className="max-w-7xl mx-auto px-6">
        <div className="text-center mb-16">
          <span className="text-orange-500 font-semibold text-sm uppercase tracking-widest">Depoimentos</span>
          <h2 className="text-4xl font-bold text-[#0f1e3d] mt-2 mb-4">
            Despachantes que já transformaram seus negócios
          </h2>
          <p className="text-slate-500 text-lg">Mais de 500 escritórios confiam no DespachaFácil.</p>
        </div>

        <div className="grid md:grid-cols-3 gap-8">
          {testimonials.map((t, i) => (
            <div key={i} className="bg-white rounded-2xl p-8 border border-gray-100 shadow-sm hover:shadow-md transition-shadow">
              <div className="flex gap-1 mb-5">
                {Array.from({ length: t.stars }).map((_, j) => (
                  <Star key={j} className="h-4 w-4 text-orange-400 fill-orange-400" />
                ))}
              </div>
              <p className="text-slate-600 leading-relaxed mb-6 text-sm">"{t.text}"</p>
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-[#0f1e3d] flex items-center justify-center text-white text-xs font-bold">
                  {t.avatar}
                </div>
                <div>
                  <p className="font-semibold text-[#0f1e3d] text-sm">{t.name}</p>
                  <p className="text-xs text-slate-500">{t.role}</p>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Stats bar */}
        <div className="mt-16 grid grid-cols-2 md:grid-cols-4 gap-8 py-12 border-t border-gray-200">
          {[
            { val: '500+', label: 'Escritórios ativos' },
            { val: '98%', label: 'Satisfação dos clientes' },
            { val: '40h', label: 'Economizadas por mês' },
            { val: '24/7', label: 'Suporte disponível' },
          ].map((s, i) => (
            <div key={i} className="text-center">
              <p className="text-4xl font-black text-orange-500 mb-1">{s.val}</p>
              <p className="text-sm text-slate-500">{s.label}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}