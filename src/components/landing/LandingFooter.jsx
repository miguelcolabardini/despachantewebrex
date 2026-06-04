import { Zap } from 'lucide-react';

export default function LandingFooter() {
  return (
    <footer className="bg-[#080f1e] text-slate-400">
      <div className="max-w-7xl mx-auto px-6 py-14">
        <div className="grid md:grid-cols-4 gap-10 mb-12">
          {/* Brand */}
          <div>
            <div className="flex items-center gap-2 mb-4">
              <div className="h-8 w-8 rounded-lg bg-orange-500 flex items-center justify-center">
                <Zap className="h-4 w-4 text-white" />
              </div>
              <span className="font-bold text-lg text-white">DespachaFácil</span>
            </div>
            <p className="text-sm leading-relaxed">
              A plataforma completa para despachantes modernos. Simplifique sua operação e cresça com inteligência.
            </p>
          </div>

          {/* Links */}
          <div>
            <h4 className="text-white font-semibold mb-4 text-sm">Produto</h4>
            <ul className="space-y-2 text-sm">
              {['Funcionalidades', 'Planos', 'Como Funciona', 'Atualizações'].map(l => (
                <li key={l}><a href="#" className="hover:text-white transition-colors">{l}</a></li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="text-white font-semibold mb-4 text-sm">Suporte</h4>
            <ul className="space-y-2 text-sm">
              {['Central de Ajuda', 'Documentação', 'Status do Sistema', 'Contato'].map(l => (
                <li key={l}><a href="#" className="hover:text-white transition-colors">{l}</a></li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="text-white font-semibold mb-4 text-sm">Legal</h4>
            <ul className="space-y-2 text-sm">
              {['Termos de Uso', 'Política de Privacidade', 'Cookies', 'LGPD'].map(l => (
                <li key={l}><a href="#" className="hover:text-white transition-colors">{l}</a></li>
              ))}
            </ul>
          </div>
        </div>

        <div className="border-t border-white/10 pt-6 flex flex-col md:flex-row items-center justify-between gap-4">
          <p className="text-xs">© 2026 DespachaFácil. Todos os direitos reservados.</p>
          <p className="text-xs">Feito com ❤️ para despachantes brasileiros</p>
        </div>
      </div>
    </footer>
  );
}