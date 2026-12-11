import { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Quote } from 'lucide-react';

// Depoimentos reais: só aparecem quando o cliente autorizou a publicação.
// Sem depoimentos autorizados, a seção inteira fica oculta.
export default function DepoimentosSection() {
  const [depoimentos, setDepoimentos] = useState([]);

  useEffect(() => {
    let ativo = true;
    base44.functions.invoke('depoimentosPublicos', {})
      .then((res) => { if (ativo) setDepoimentos(res?.data?.depoimentos || []); })
      .catch(() => { if (ativo) setDepoimentos([]); });
    return () => { ativo = false; };
  }, []);

  if (depoimentos.length === 0) return null;

  return (
    <section className="py-28 bg-[#07111f]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="text-center mb-16">
          <span className="text-red-500 font-bold text-xs uppercase tracking-[0.25em]">Depoimentos</span>
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-black text-white mt-3 mb-5 leading-tight">
            Quem já usa, conta como é
          </h2>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {depoimentos.map((d, i) => (
            <div key={i} className="bg-[#0d1b2e] border border-white/5 p-6 sm:p-8">
              <Quote className="h-5 w-5 text-red-400 mb-4" />
              <p className="text-slate-300 leading-relaxed text-sm whitespace-pre-line">{d.texto}</p>
              <div className="mt-6 pt-4 border-t border-white/5">
                <p className="text-white font-semibold text-sm">{d.nome}</p>
                {d.cargo && <p className="text-slate-500 text-xs mt-0.5">{d.cargo}</p>}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}