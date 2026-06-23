const features = [
  {
    title: 'Gestão de Processos',
    desc: 'Acompanhe cada processo do início ao fim com histórico completo, status em tempo real e alertas automáticos.',
    img: 'https://images.unsplash.com/photo-1568992687947-868a62a9f521?w=600&q=80&auto=format&fit=crop',
    label: 'Processos',
  },
  {
    title: 'Cadastro de Clientes',
    desc: 'Base de clientes organizada com histórico de atendimentos, veículos vinculados e comunicação integrada.',
    img: 'https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?w=600&q=80&auto=format&fit=crop',
    label: 'Clientes',
  },
  {
    title: 'Controle Financeiro',
    desc: 'Cobranças, recibos, controle de pagamentos e relatórios financeiros detalhados para o seu negócio.',
    img: 'https://images.unsplash.com/photo-1611974789855-9c2a0a7236a3?w=600&q=80&auto=format&fit=crop',
    label: 'Financeiro',
  },
  {
    title: 'Agendamentos',
    desc: 'Calendário inteligente para prazos, reuniões, vistorias e entregas com lembretes automáticos.',
    img: 'https://images.unsplash.com/photo-1506784365847-bbad939e9335?w=600&q=80&auto=format&fit=crop',
    label: 'Agenda',
  },
  {
    title: 'Consulta de Veículos',
    desc: 'Pesquise informações de veículos por placa com dados de débitos, multas e situação cadastral via IA.',
    img: 'https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?w=600&q=80&auto=format&fit=crop',
    label: 'Veículos',
  },
  {
    title: 'Relatórios & BI',
    desc: 'Dashboards com indicadores de desempenho, receita mensal e análise completa do seu escritório.',
    img: 'https://images.unsplash.com/photo-1551288049-bebda4e38f71?w=600&q=80&auto=format&fit=crop',
    label: 'Relatórios',
  },
  {
    title: 'Documentos Seguros',
    desc: 'Armazene e organize CNH, CRLV, CRV e demais documentos com acesso seguro em nuvem.',
    img: 'https://images.unsplash.com/photo-1450101499163-c8848c66ca85?w=600&q=80&auto=format&fit=crop',
    label: 'Documentos',
  },
  {
    title: 'IA para Clientes',
    desc: 'Agente virtual que responde clientes sobre status de processos e documentos pendentes automaticamente.',
    img: 'https://images.unsplash.com/photo-1677442135703-1787eea5ce01?w=600&q=80&auto=format&fit=crop',
    label: 'Inteligência Artificial',
  },
];

export default function FeaturesSection() {
  return (
    <section id="funcionalidades" className="py-28 bg-[#07111f]">
      <div className="max-w-7xl mx-auto px-6">
        {/* Header */}
        <div className="text-center mb-20">
          <span className="text-red-500 font-bold text-xs uppercase tracking-[0.25em]">Funcionalidades</span>
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-black text-white mt-3 mb-5 leading-tight">
            Tudo que seu escritório precisa
          </h2>
          <p className="text-slate-400 text-base sm:text-lg max-w-2xl mx-auto leading-relaxed">
            Uma plataforma completa desenvolvida especialmente para despachantes, com todas as ferramentas para escalar seu negócio.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {features.map((f, i) => (
            <div key={i} className="group relative overflow-hidden rounded-xl border border-white/5 bg-[#0d1b2e] hover:border-red-500/30 transition-all duration-400 cursor-default">
              {/* Image */}
              <div className="relative h-44 overflow-hidden">
                <img
                  src={f.img}
                  alt={f.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  style={{ filter: 'brightness(0.55) saturate(0.9)' }}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0d1b2e] via-[#0d1b2e]/20 to-transparent" />
                {/* Label tag */}
                <span className="absolute top-3 left-3 bg-red-600/90 text-white text-[10px] font-bold px-2.5 py-1 uppercase tracking-wider">
                  {f.label}
                </span>
              </div>
              {/* Text */}
              <div className="p-5">
                <h3 className="font-bold text-white mb-2 text-sm">{f.title}</h3>
                <p className="text-xs text-slate-400 leading-relaxed">{f.desc}</p>
              </div>
              {/* Bottom accent on hover */}
              <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-red-600 scale-x-0 group-hover:scale-x-100 transition-transform duration-300 origin-left" />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}