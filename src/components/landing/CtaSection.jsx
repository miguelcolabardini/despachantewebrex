import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { ArrowRight, Users } from 'lucide-react';

export default function CtaSection() {
  const navigate = useNavigate();

  return (
    <section className="py-28 bg-[#050d1a] relative overflow-hidden">
      <div className="absolute inset-0 opacity-[0.03]" style={{
        backgroundImage: 'linear-gradient(#4a90d9 1px, transparent 1px), linear-gradient(90deg, #4a90d9 1px, transparent 1px)',
        backgroundSize: '60px 60px'
      }} />
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-px h-full bg-gradient-to-b from-transparent via-red-600/20 to-transparent" />

      <div className="relative max-w-4xl mx-auto px-6 text-center">
        <span className="text-red-500 font-bold text-xs uppercase tracking-[0.25em]">Acesso Antecipado</span>
        <h2 className="text-3xl sm:text-4xl md:text-6xl font-black text-white mt-4 mb-6 leading-tight uppercase">
          Pronto para modernizar seu despachante?
        </h2>
        <p className="text-base sm:text-lg text-slate-400 mb-12 max-w-2xl mx-auto leading-relaxed">
          As vagas do acesso antecipado são limitadas. Acesse a plataforma ou entre na lista de espera.
        </p>
        <div className="flex flex-col sm:flex-row gap-4 justify-center">
          <Button
            className="bg-red-600 hover:bg-red-700 text-white font-black text-sm px-12 h-14 rounded-none uppercase tracking-widest shadow-xl shadow-red-900/30"
            onClick={() => navigate('/login')}
          >
            Entrar <ArrowRight className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            className="border-white/20 text-white hover:bg-white/8 h-14 px-12 rounded-none text-sm tracking-widest uppercase font-semibold"
            onClick={() => document.getElementById('inscricao-beta')?.scrollIntoView({ behavior: 'smooth' })}
          >
            <Users className="h-4 w-4 mr-2" />
            Participar da Lista de Espera
          </Button>
        </div>
        <p className="text-xs text-slate-600 mt-8 tracking-widest uppercase">Acesso antecipado mediante aprovação</p>
      </div>
    </section>
  );
}