import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { ArrowRight, CheckCircle, ChevronRight } from 'lucide-react';

const highlights = [
  'Gestão completa de processos',
  'Controle financeiro integrado',
  'Agendamentos e documentos',
];

export default function HeroSection() {
  const navigate = useNavigate();

  return (
    <section className="relative min-h-screen bg-[#050d1a] flex items-center overflow-hidden">
      {/* Subtle grid overlay */}
      <div className="absolute inset-0 opacity-[0.04]" style={{
        backgroundImage: 'linear-gradient(#4a90d9 1px, transparent 1px), linear-gradient(90deg, #4a90d9 1px, transparent 1px)',
        backgroundSize: '60px 60px'
      }} />

      {/* Left - Car image (half coverage) */}
      <div className="absolute left-0 top-0 bottom-0 w-[42%] overflow-hidden hidden md:block">
        <img
          src="https://base44.app/api/apps/6a2037effb4227d62f342e6a/files/mp/public/6a2037effb4227d62f342e6a/f83e4c98b1fe5327c36758b0347c9d41_landing-hero.jpg"
          alt="Frente de um carro esportivo prata estacionado em uma rua com palmeiras"
          className="w-full h-full object-cover object-center"
          style={{ filter: 'brightness(0.65) saturate(1.1)' }}
        />
        {/* Gradient fade right */}
        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-[#050d1a]/60 to-[#050d1a]" />
        {/* Gradient fade bottom */}
        <div className="absolute inset-0 bg-gradient-to-t from-[#050d1a]/80 via-transparent to-transparent" />
      </div>

      {/* Content */}
      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 py-24 md:py-32 w-full">
        <div className="md:ml-[40%] max-w-2xl">
          {/* Badge */}
          <div className="inline-flex items-center gap-2 bg-red-600/15 border border-red-500/25 rounded-full px-4 py-1.5 mb-8">
            <span className="w-1.5 h-1.5 bg-red-400 rounded-full animate-pulse" />
            <span className="text-red-300 text-xs font-semibold tracking-wider uppercase">Feito para despachantes</span>
          </div>

          {/* Headline */}
          <h1 className="text-3xl sm:text-5xl md:text-6xl lg:text-7xl font-black text-white leading-[1.05] tracking-tight mb-6 uppercase">
            Gerencie seu{' '}
            <span className="text-red-500 underline decoration-red-500/60 underline-offset-4">
              Despachante
            </span>{' '}
            com inteligência
          </h1>

          {/* Subheadline */}
          <p className="text-base md:text-lg text-slate-300 leading-relaxed mb-8 max-w-xl">
            Plataforma completa para despachantes modernos. Controle processos, documentos, finanças e clientes em um único lugar.
          </p>

          {/* Checklist */}
          <div className="flex flex-col gap-2.5 mb-10">
            {highlights.map((h, i) => (
              <div key={i} className="flex items-center gap-3 text-slate-300">
                <CheckCircle className="h-4 w-4 text-red-400 flex-shrink-0" />
                <span className="text-sm font-medium">{h}</span>
              </div>
            ))}
          </div>

          {/* CTAs */}
          <div className="flex flex-col sm:flex-row gap-3">
            <Button
              className="bg-red-600 hover:bg-red-700 text-white font-bold text-sm px-8 h-12 rounded-none tracking-widest uppercase shadow-lg shadow-red-900/30"
              onClick={() => navigate('/login')}
            >
              Entrar <ArrowRight className="h-4 w-4" />
            </Button>
            <Button
              variant="outline"
              className="border-white/20 text-white hover:bg-white/8 h-12 px-8 rounded-none text-sm tracking-widest uppercase font-semibold"
              onClick={() => document.getElementById('como-funciona')?.scrollIntoView({ behavior: 'smooth' })}
            >
              Solicitar Demonstração <ChevronRight className="h-4 w-4" />
            </Button>
          </div>

          <p className="text-xs text-slate-500 mt-6 tracking-wide">Acesso antecipado mediante aprovação</p>
        </div>
      </div>

      {/* Bottom fade */}
      <div className="absolute bottom-0 left-0 right-0 h-24 bg-gradient-to-t from-[#050d1a] to-transparent" />
    </section>
  );
}