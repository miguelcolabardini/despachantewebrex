import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { ArrowRight, CheckCircle, Play } from 'lucide-react';

const highlights = [
  'Gestão completa de processos',
  'Controle financeiro integrado',
  'Agendamentos e documentos',
];

export default function HeroSection() {
  const navigate = useNavigate();

  return (
    <section className="relative min-h-screen bg-[#0f1e3d] flex items-center overflow-hidden">
      {/* Background decoration */}
      <div className="absolute inset-0">
        <div className="absolute top-1/4 right-0 w-[600px] h-[600px] bg-orange-500/10 rounded-full blur-3xl" />
        <div className="absolute bottom-0 left-1/4 w-[400px] h-[400px] bg-blue-500/10 rounded-full blur-3xl" />
        <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjAiIGhlaWdodD0iNjAiIHZpZXdCb3g9IjAgMCA2MCA2MCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48ZyBmaWxsPSJub25lIiBmaWxsLXJ1bGU9ImV2ZW5vZGQiPjxnIGZpbGw9IiNmZmZmZmYiIGZpbGwtb3BhY2l0eT0iMC4wMyI+PHBhdGggZD0iTTM2IDM0di00aC0ydjRoLTR2MmgxNHYtMmgtNHptMC0zMFYwaDJ2NGg0djJIMzZWNGgtNHYtMmg0eiIvPjwvZz48L2c+PC9zdmc+')] opacity-50" />
      </div>

      <div className="relative max-w-7xl mx-auto px-6 py-32 grid md:grid-cols-2 gap-16 items-center">
        {/* Left */}
        <div>
          <div className="inline-flex items-center gap-2 bg-orange-500/20 border border-orange-500/30 rounded-full px-4 py-1.5 mb-6">
            <span className="w-2 h-2 bg-orange-400 rounded-full animate-pulse" />
            <span className="text-orange-300 text-sm font-medium">Sistema nº 1 para despachantes</span>
          </div>

          <h1 className="text-5xl md:text-6xl font-bold text-white leading-tight mb-6">
            Gerencie seu <span className="text-orange-400">despachante</span> com inteligência
          </h1>

          <p className="text-lg text-slate-300 leading-relaxed mb-8">
            Plataforma completa para despachantes modernos. Controle processos, documentos, finanças e clientes em um único lugar.
          </p>

          <div className="flex flex-col gap-2 mb-10">
            {highlights.map((h, i) => (
              <div key={i} className="flex items-center gap-2 text-slate-300">
                <CheckCircle className="h-4 w-4 text-orange-400 flex-shrink-0" />
                <span className="text-sm">{h}</span>
              </div>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row gap-4">
            <Button
              className="bg-orange-500 hover:bg-orange-600 text-white font-bold text-base px-8 h-12 rounded-xl"
              onClick={() => navigate('/app')}
            >
              Começar Grátis <ArrowRight className="h-5 w-5" />
            </Button>
            <Button
              variant="outline"
              className="border-white/20 text-white hover:bg-white/10 h-12 px-8 rounded-xl text-base"
              onClick={() => document.getElementById('como-funciona')?.scrollIntoView({ behavior: 'smooth' })}
            >
              <Play className="h-4 w-4 mr-2" /> Ver demonstração
            </Button>
          </div>

          <p className="text-xs text-slate-500 mt-4">Sem cartão de crédito. Teste por 14 dias grátis.</p>
        </div>

        {/* Right - Dashboard mockup */}
        <div className="hidden md:block">
          <div className="relative">
            <div className="bg-white/5 backdrop-blur border border-white/10 rounded-2xl p-4 shadow-2xl">
              <div className="flex items-center gap-2 mb-4">
                <div className="w-3 h-3 rounded-full bg-red-400" />
                <div className="w-3 h-3 rounded-full bg-yellow-400" />
                <div className="w-3 h-3 rounded-full bg-green-400" />
                <div className="flex-1 bg-white/10 rounded-md h-5 ml-2" />
              </div>
              <div className="grid grid-cols-3 gap-3 mb-4">
                {[{ label: 'Processos', val: '142', color: 'text-blue-400' }, { label: 'Receita', val: 'R$ 28k', color: 'text-orange-400' }, { label: 'Clientes', val: '87', color: 'text-green-400' }].map(c => (
                  <div key={c.label} className="bg-white/5 border border-white/10 rounded-xl p-3">
                    <p className="text-xs text-slate-400">{c.label}</p>
                    <p className={`text-xl font-bold ${c.color}`}>{c.val}</p>
                  </div>
                ))}
              </div>
              <div className="space-y-2">
                {['Transferência - João Silva', 'Licenciamento - Maria Lima', 'IPVA - Auto Peças ME', 'Emplacamento - Carlos Souza'].map((p, i) => (
                  <div key={i} className="flex items-center gap-3 bg-white/5 rounded-lg px-3 py-2">
                    <div className={`w-2 h-2 rounded-full flex-shrink-0 ${i === 0 ? 'bg-orange-400' : i === 1 ? 'bg-blue-400' : i === 2 ? 'bg-green-400' : 'bg-purple-400'}`} />
                    <span className="text-xs text-slate-300 flex-1">{p}</span>
                    <span className="text-xs text-slate-500">Hoje</span>
                  </div>
                ))}
              </div>
            </div>
            {/* Floating badge */}
            <div className="absolute -bottom-4 -left-4 bg-orange-500 rounded-xl px-4 py-2 shadow-lg">
              <p className="text-white text-xs font-semibold">+12 processos esse mês</p>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom wave */}
      <div className="absolute bottom-0 left-0 right-0">
        <svg viewBox="0 0 1440 60" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M0 60L1440 60L1440 20C1200 60 900 0 720 20C540 40 240 0 0 20L0 60Z" fill="white" />
        </svg>
      </div>
    </section>
  );
}