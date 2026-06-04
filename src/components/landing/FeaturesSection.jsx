import { FileText, Users, DollarSign, Calendar, Car, BarChart3, Shield, Zap } from 'lucide-react';

const features = [
  {
    icon: FileText,
    title: 'Gestão de Processos',
    desc: 'Acompanhe cada processo do início ao fim com histórico completo, status em tempo real e alertas automáticos.',
    color: 'bg-blue-100 text-blue-600',
  },
  {
    icon: Users,
    title: 'Cadastro de Clientes',
    desc: 'Base de clientes organizada com histórico de atendimentos, veículos vinculados e comunicação integrada.',
    color: 'bg-orange-100 text-orange-600',
  },
  {
    icon: DollarSign,
    title: 'Controle Financeiro',
    desc: 'Cobranças, recibos, controle de pagamentos e relatórios financeiros detalhados para o seu negócio.',
    color: 'bg-green-100 text-green-600',
  },
  {
    icon: Calendar,
    title: 'Agendamentos',
    desc: 'Calendário inteligente para prazos, reuniões, vistorias e entregas com lembretes automáticos.',
    color: 'bg-purple-100 text-purple-600',
  },
  {
    icon: Car,
    title: 'Consulta de Veículos',
    desc: 'Pesquise informações de veículos por placa com dados de débitos, multas e situação cadastral via IA.',
    color: 'bg-cyan-100 text-cyan-600',
  },
  {
    icon: BarChart3,
    title: 'Relatórios & BI',
    desc: 'Dashboards com indicadores de desempenho, receita mensal e análise completa do seu escritório.',
    color: 'bg-indigo-100 text-indigo-600',
  },
  {
    icon: Shield,
    title: 'Documentos Seguros',
    desc: 'Armazene e organize CNH, CRLV, CRV e demais documentos com acesso seguro em nuvem.',
    color: 'bg-red-100 text-red-600',
  },
  {
    icon: Zap,
    title: 'IA para Clientes',
    desc: 'Agente virtual que responde clientes sobre status de processos e documentos pendentes automaticamente.',
    color: 'bg-yellow-100 text-yellow-600',
  },
];

export default function FeaturesSection() {
  return (
    <section id="funcionalidades" className="py-24 bg-white">
      <div className="max-w-7xl mx-auto px-6">
        <div className="text-center mb-16">
          <span className="text-orange-500 font-semibold text-sm uppercase tracking-widest">Funcionalidades</span>
          <h2 className="text-4xl font-bold text-[#0f1e3d] mt-2 mb-4">
            Tudo que seu escritório precisa
          </h2>
          <p className="text-slate-500 text-lg max-w-2xl mx-auto">
            Uma plataforma completa desenvolvida especialmente para despachantes, com todas as ferramentas para escalar seu negócio.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {features.map((f, i) => (
            <div key={i} className="group p-6 rounded-2xl border border-gray-100 hover:border-orange-200 hover:shadow-lg transition-all duration-300 cursor-default">
              <div className={`w-12 h-12 rounded-xl ${f.color} flex items-center justify-center mb-4 group-hover:scale-110 transition-transform`}>
                <f.icon className="h-6 w-6" />
              </div>
              <h3 className="font-semibold text-[#0f1e3d] mb-2">{f.title}</h3>
              <p className="text-sm text-slate-500 leading-relaxed">{f.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}