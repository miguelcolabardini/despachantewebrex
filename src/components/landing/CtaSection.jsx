import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { ArrowRight, ChevronRight } from 'lucide-react';

export default function CtaSection() {
  const navigate = useNavigate();

  return (
    <section className="py-28 bg-[#050d1a] relative overflow-hidden">
      {/* Decorative lines */}
      <div className="absolute inset-0 opacity-[0.03]" style={{
        backgroundImage: 'linear-gradient(#4a90d9 1px, transparent 1px), linear-gradient(90deg, #4a90d9 1px, transparent 1px)',
        backgroundSize: '60px 60px'
      }} />
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-px h-full bg-gradient-to-b from-transparent via-red-600/20 to-transparent" />

      <div className="relative max-w-4xl mx-auto px-6 text-center">
        <span className="text-red-500 font-bold text-xs uppercase tracking-[0.25em]">Comece Hoje</span>
        <h2 className="text-4xl md:text-6xl font-black text-white mt-4 mb-6 leading-tight uppercase">
          Pronto para modernizar seu despachante?
        </h2>
        <p className="text-lg text-slate-400 mb-12 max-w-2xl mx-auto leading-relaxed">
          Junte-se a mais de 500 escritórios que já economizam tempo e aumentaram sua receita com o DespachaFácil.
        </p>
        <div className="flex flex-col sm:flex-row gap-4 justify-center">
          <Button
            className="bg-red-600 hover:bg-red-700 text-white font-black text-sm px-12 h-14 rounded-none uppercase tracking-widest shadow-xl shadow-red-900/30"
            onClick={() => navigate('/app')}
          >
            Começar Grátis Agora <ArrowRight className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            className="border-white/15 text-slate-300 hover:bg-white/5 hover:text-white h-14 px-10 rounded-none text-sm uppercase tracking-widest font-bold"
            onClick={() => navigate('/app')}
          >
            Ver Demonstração <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
        <p className="text-xs text-slate-600 mt-8 tracking-widest uppercase">14 dias grátis • Sem cartão de crédito • Cancele quando quiser</p>
      </div>
    </section>
  );
}