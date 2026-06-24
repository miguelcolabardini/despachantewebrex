import { Zap } from 'lucide-react';

export default function LandingFooter() {
  return (
    <footer className="bg-[#030810] text-slate-500 border-t border-white/5">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 md:py-16">
        <div className="grid md:grid-cols-4 gap-10 mb-12">
          {/* Brand */}
          <div>
            <div className="flex items-center gap-2.5 mb-5">
              <div className="h-8 w-8 rounded bg-red-600 flex items-center justify-center">
                <Zap className="h-4 w-4 text-white" />
              </div>
              <span className="font-black text-lg text-white tracking-tight">DespachanteWebrex</span>
            </div>
            <p className="text-sm leading-relaxed text-slate-500">
              A plataforma completa para despachantes modernos. Simplifique sua operação e cresça com inteligência.
            </p>
          </div>

          <div>
            <h4 className="text-white font-bold mb-5 text-xs uppercase tracking-widest">Produto</h4>
            <ul className="space-y-3 text-sm">
              {[
                { label: 'Funcionalidades', href: '#funcionalidades' },
                { label: 'Planos', href: '#planos' },
                { label: 'Como Funciona', href: '#como-funciona' },
                { label: 'Sobre', href: '/sobre' },
                { label: 'Portal do Cliente', href: '/portal' },
              ].map(l => (
                <li key={l.label}><a href={l.href} className="hover:text-white transition-colors text-xs">{l.label}</a></li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="text-white font-bold mb-5 text-xs uppercase tracking-widest">Suporte</h4>
            <ul className="space-y-3 text-sm">
              {[
                { label: 'Central de Ajuda', href: '#' },
                { label: 'Documentação', href: '#' },
                { label: 'Status do Sistema', href: '#' },
                { label: 'Contato', href: '/contato' },
              ].map(l => (
                <li key={l.label}><a href={l.href} className="hover:text-white transition-colors text-xs">{l.label}</a></li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="text-white font-bold mb-5 text-xs uppercase tracking-widest">Legal</h4>
            <ul className="space-y-3 text-sm">
              {['Termos de Uso', 'Política de Privacidade', 'Cookies', 'LGPD'].map(l => (
                <li key={l}><a href="#" className="hover:text-white transition-colors text-xs">{l}</a></li>
              ))}
            </ul>
          </div>
        </div>

        <div className="border-t border-white/5 pt-8 flex flex-col md:flex-row items-center justify-between gap-4">
          <p className="text-xs tracking-wide">© 2026 DespachanteWebrex. Todos os direitos reservados.</p>
          <p className="text-xs tracking-wide">Feito com ❤️ para despachantes brasileiros</p>
        </div>
      </div>
    </footer>
  );
}