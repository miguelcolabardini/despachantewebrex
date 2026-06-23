import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Zap, Shield, Users, TrendingUp } from 'lucide-react';

export default function Sobre() {
  return (
    <div className="min-h-screen bg-[#030810] text-white">
      {/* Navbar mínima */}
      <nav className="border-b border-white/5 bg-[#050d1a]/95 backdrop-blur">
        <div className="max-w-7xl mx-auto px-6 flex items-center justify-between h-16">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded bg-red-600 flex items-center justify-center">
              <Zap className="h-4 w-4 text-white" />
            </div>
            <span className="font-black text-lg tracking-tight">DespachanteWebrex</span>
          </Link>
          <Link to="/">
            <Button variant="ghost" className="text-slate-400 hover:text-white text-xs">← Voltar</Button>
          </Link>
        </div>
      </nav>

      <main className="max-w-4xl mx-auto px-6 py-20">
        <h1 className="text-4xl md:text-5xl font-black tracking-tight mb-8">
          Sobre a{' '}
          <span className="bg-gradient-to-r from-red-500 to-red-400 bg-clip-text text-transparent">
            DespachanteWebrex
          </span>
        </h1>

        <div className="prose prose-invert max-w-none space-y-6 text-slate-300 leading-relaxed">
          <p className="text-lg font-medium text-white">
            A DespachanteWebrex é a plataforma completa para despachantes modernos que querem
            simplificar operações, organizar processos e escalar seus negócios com inteligência.
          </p>

          <p>
            Nascemos da necessidade real de despachantes brasileiros que enfrentam diariamente
            o desafio de gerenciar dezenas de processos simultâneos — cada um com prazos,
            documentos, taxas e clientes distintos. Nossa plataforma centraliza tudo em um só
            lugar: do cadastro do cliente à entrega do documento, passando por orçamentos,
            agendamentos, cobranças e relatórios.
          </p>

          <p>
            Com a DespachanteWebrex, você gerencia <strong>clientes e veículos</strong> com ficha
            completa, cria <strong>orçamentos profissionais</strong> em segundos, acompanha o
            <strong>status de cada processo</strong> em tempo real, controla
            <strong>documentos pendentes e recebidos</strong>, emite
            <strong>cobranças e controle financeiro</strong>, e agenda
            <strong>compromissos com lembretes</strong>. Tudo integrado com
            <strong>WhatsApp</strong> para comunicação instantânea com seus clientes, sem custos
            adicionais.
          </p>

          <p>
            Nossa plataforma foi projetada para atender desde o despachante autônomo até
            escritórios com múltiplos operadores. Trabalhamos com todos os tipos de serviço:
            transferência de propriedade, emplacamento, licenciamento anual, IPVA, multas,
            recall, baixa de veículo, emissão de CRLV e CRV, entre outros.
          </p>

          <p>
            Somos uma equipe apaixonada por tecnologia e pelo setor automotivo, comprometida
            em entregar uma ferramenta que realmente resolva os problemas do dia a dia do
            despachante. Acreditamos que burocracia não precisa ser sinônimo de lentidão —
            com as ferramentas certas, cada processo flui com eficiência e transparência.
          </p>
        </div>

        {/* Diferenciais */}
        <div className="grid sm:grid-cols-2 gap-6 mt-16">
          {[
            {
              icon: Shield,
              title: 'Segurança',
              desc: 'Seus dados protegidos com criptografia de ponta a ponta. Conformidade total com a LGPD.',
            },
            {
              icon: Users,
              title: 'Foco no Cliente',
              desc: 'Experiência desenhada para facilitar a comunicação e fidelizar seus clientes.',
            },
            {
              icon: TrendingUp,
              title: 'Crescimento',
              desc: 'Relatórios inteligentes que mostram onde seu negócio está ganhando e onde pode melhorar.',
            },
            {
              icon: Zap,
              title: 'Velocidade',
              desc: 'Interface rápida e responsiva. Faça em minutos o que antes levava horas.',
            },
          ].map((item, i) => (
            <div key={i} className="bg-white/5 border border-white/10 rounded-xl p-6">
              <div className="w-10 h-10 rounded-lg bg-red-600/20 flex items-center justify-center mb-4">
                <item.icon className="h-5 w-5 text-red-400" />
              </div>
              <h3 className="font-bold text-white mb-2">{item.title}</h3>
              <p className="text-sm text-slate-400">{item.desc}</p>
            </div>
          ))}
        </div>

        <div className="mt-16 text-center">
          <Link to="/">
            <Button className="bg-red-600 hover:bg-red-700 text-white font-bold px-8 h-11 rounded-lg">
              Conheça nossos planos
            </Button>
          </Link>
        </div>
      </main>

      {/* Footer mínima */}
      <footer className="border-t border-white/5 bg-[#050d1a] py-6 text-center">
        <p className="text-xs text-slate-500">© 2026 DespachanteWebrex. Todos os direitos reservados.</p>
      </footer>
    </div>
  );
}