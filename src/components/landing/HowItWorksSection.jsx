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
    <section id="como-funciona" className="py-24 bg-[#f8fafc]">
      <div className="max-w-7xl mx-auto px-6">
        <div className="text-center mb-16">
          <span className="text-orange-500 font-semibold text-sm uppercase tracking-widest">Como Funciona</span>
          <h2 className="text-4xl font-bold text-[#0f1e3d] mt-2 mb-4">
            Simples de usar desde o primeiro dia
          </h2>
          <p className="text-slate-500 text-lg max-w-2xl mx-auto">
            Em menos de 15 minutos você já tem seu escritório configurado e pronto para operar.
          </p>
        </div>

        <div className="relative">
          {/* Connecting line */}
          <div className="hidden lg:block absolute top-10 left-0 right-0 h-0.5 bg-gradient-to-r from-transparent via-orange-200 to-transparent" />

          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-8">
            {steps.map((s, i) => (
              <div key={i} className="relative flex flex-col items-center text-center group">
                <div className="relative z-10 w-20 h-20 rounded-2xl bg-[#0f1e3d] flex flex-col items-center justify-center mb-6 group-hover:bg-orange-500 transition-colors shadow-lg">
                  <span className="text-2xl font-black text-orange-400 group-hover:text-white transition-colors leading-none">{s.num}</span>
                </div>
                <h3 className="font-bold text-[#0f1e3d] mb-3 text-lg">{s.title}</h3>
                <p className="text-slate-500 text-sm leading-relaxed">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}