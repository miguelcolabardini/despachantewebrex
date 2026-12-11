const steps = [
  {
    num: '01',
    title: 'Cadastre seus clientes e veículos',
    desc: 'Importe ou cadastre sua base de clientes com CPF/CNPJ, veículos e histórico de atendimentos.',
  },
  {
    num: '02',
    title: 'Abra e gerencie processos',
    desc: 'Crie processos vinculados a clientes e veículos, defina o serviço, prazo e valor. O sistema organiza tudo automaticamente.',
  },
  {
    num: '03',
    title: 'Acompanhe documentos e prazos',
    desc: 'Checklist automático de documentos, alertas de vencimento e histórico completo de cada etapa do processo.',
  },
  {
    num: '04',
    title: 'Receba e controle pagamentos',
    desc: 'Emita cobranças, registre pagamentos e acompanhe a saúde financeira do seu escritório em tempo real.',
  },
];

export default function HowItWorksSection() {
  return (
    <section id="como-funciona" className="py-28 bg-[#050d1a] relative overflow-hidden">
      {/* Subtle background accent */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[400px] bg-blue-800/8 rounded-full blur-3xl" />

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6">
        <div className="text-center mb-20">
          <span className="text-red-500 font-bold text-xs uppercase tracking-[0.25em]">Como Funciona</span>
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-black text-white mt-3 mb-5 leading-tight">
            Simples de usar desde o primeiro dia
          </h2>
          <p className="text-slate-400 text-base sm:text-lg max-w-2xl mx-auto leading-relaxed">
            Cadastre seus dados uma vez e passe a acompanhar processos, documentos e pagamentos em um só lugar.
          </p>
        </div>

        <div className="relative grid md:grid-cols-2 lg:grid-cols-4 gap-8">
          {/* Connecting line desktop */}
          <div className="hidden lg:block absolute top-8 left-[12.5%] right-[12.5%] h-px bg-gradient-to-r from-transparent via-red-600/30 to-transparent" />

          {steps.map((s, i) => (
            <div key={i} className="group flex flex-col items-center text-center">
              {/* Number circle */}
              <div className="relative z-10 w-16 h-16 rounded-none bg-[#0d1b2e] border border-red-600/30 group-hover:bg-red-600 group-hover:border-red-600 flex items-center justify-center mb-6 transition-all duration-300 shadow-lg">
                <span className="text-2xl font-black text-red-500 group-hover:text-white transition-colors leading-none">{s.num}</span>
              </div>
              <h3 className="font-bold text-white mb-3 text-base leading-snug">{s.title}</h3>
              <p className="text-slate-400 text-sm leading-relaxed">{s.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}