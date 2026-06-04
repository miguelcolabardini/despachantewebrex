import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { ArrowRight } from 'lucide-react';

export default function CtaSection() {
  const navigate = useNavigate();

  return (
    <section className="py-24 bg-[#0f1e3d] relative overflow-hidden">
      <div className="absolute inset-0">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-orange-500/10 rounded-full blur-3xl" />
      </div>
      <div className="relative max-w-4xl mx-auto px-6 text-center">
        <h2 className="text-4xl md:text-5xl font-bold text-white mb-6 leading-tight">
          Pronto para modernizar seu despachante?
        </h2>
        <p className="text-lg text-slate-300 mb-10 max-w-2xl mx-auto">
          Junte-se a mais de 500 escritórios que já economizam tempo e aumentaram sua receita com o DespachaFácil.
        </p>
        <div className="flex flex-col sm:flex-row gap-4 justify-center">
          <Button
            className="bg-orange-500 hover:bg-orange-600 text-white font-bold text-lg px-10 h-14 rounded-xl"
            onClick={() => navigate('/app')}
          >
            Começar Grátis Agora <ArrowRight className="h-5 w-5" />
          </Button>
          <Button
            variant="outline"
            className="border-white/20 text-white hover:bg-white/10 h-14 px-10 rounded-xl text-lg"
            onClick={() => navigate('/app')}
          >
            Ver Demonstração
          </Button>
        </div>
        <p className="text-xs text-slate-500 mt-6">14 dias grátis • Sem cartão de crédito • Cancele quando quiser</p>
      </div>
    </section>
  );
}