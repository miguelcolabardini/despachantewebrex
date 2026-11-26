const IMG = 'https://base44.app/api/apps/6a2037effb4227d62f342e6a/files/mp/public/6a2037effb4227d62f342e6a/';

const features = [
  {
    title: 'Gestão de Processos',
    desc: 'Acompanhe cada processo do início ao fim com histórico completo, status em tempo real e alertas automáticos.',
    img: IMG + '8508a6c62dda7fce061fb0dd9647ada7_landing-processos.jpg',
    alt: 'Foto ilustrativa da gestão de processos de veículos',
    label: 'Processos',
  },
  {
    title: 'Cadastro de Clientes',
    desc: 'Base de clientes organizada com histórico de atendimentos, veículos vinculados e comunicação integrada.',
    img: IMG + '86c586288dc7f9210ad957576778db48_landing-clientes.jpg',
    alt: 'Foto ilustrativa de atendimento ao cliente',
    label: 'Clientes',
  },
  {
    title: 'Controle Financeiro',
    desc: 'Cobranças, recibos, controle de pagamentos e relatórios financeiros detalhados para o seu negócio.',
    img: IMG + '14efbdab062b3ef50e93b5dc28806e79_landing-financeiro.jpg',
    alt: 'Foto ilustrativa de controle financeiro',
    label: 'Financeiro',
  },
  {
    title: 'Agendamentos',
    desc: 'Calendário inteligente para prazos, reuniões, vistorias e entregas com lembretes automáticos.',
    img: IMG + 'f52b1cf26ab902d9a69a98035b50e2d7_landing-agenda.jpg',
    alt: 'Foto ilustrativa de agenda e calendário',
    label: 'Agenda',
  },
  {
    title: 'Relatórios & BI',
    desc: 'Dashboards com indicadores de desempenho, receita mensal e análise completa do seu escritório.',
    img: IMG + '7bd5b36e499307ad48b32b08345d5ade_landing-relatorios.jpg',
    alt: 'Foto ilustrativa de painel com gráficos e indicadores',
    label: 'Relatórios',
  },
  {
    title: 'Documentos Seguros',
    desc: 'Armazene e organize CNH, CRLV, CRV e demais documentos com acesso seguro em nuvem.',
    img: IMG + '1b26f68269c02f00ab6023536f25b2be_landing-documentos.jpg',
    alt: 'Foto ilustrativa de documentos sendo organizados',
    label: 'Documentos',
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

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {features.map((f, i) => (
            <div key={i} className="group relative overflow-hidden rounded-xl border border-white/5 bg-[#0d1b2e] hover:border-red-500/30 transition-all duration-400 cursor-default">
              {/* Image */}
              <div className="relative h-44 overflow-hidden">
                <img
                  src={f.img}
                  alt={f.alt}
                  loading="lazy"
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