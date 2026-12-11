import LogoWebrex from '@/components/shared/LogoWebrex';
import { abrirConfiguracoesCookies } from '@/lib/consentimento';
import { EMPRESA } from '@/lib/empresa-legal';

export default function LandingFooter() {
  return (
    <footer className="bg-[#030810] text-slate-500 border-t border-white/5">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 md:py-16">
        <div className="grid md:grid-cols-4 gap-10 mb-12">
          {/* Brand */}
          <div>
            <div className="flex items-center gap-2.5 mb-5">
              <LogoWebrex className="h-8 w-auto" />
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
                { label: 'Central de Ajuda', href: '/ajuda' },
                { label: 'Documentação', href: '/documentacao' },
                { label: 'Status do Sistema', href: '/status' },
                { label: 'Contato', href: '/contato' },
              ].map(l => (
                <li key={l.label}><a href={l.href} className="hover:text-white transition-colors text-xs">{l.label}</a></li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="text-white font-bold mb-5 text-xs uppercase tracking-widest">Legal</h4>
            <ul className="space-y-3 text-sm">
              {[
                { label: 'Termos de Uso', href: '/termos-de-uso' },
                { label: 'Política de Privacidade', href: '/politica-de-privacidade' },
                { label: 'Política de Cookies', href: '/politica-de-cookies' },
                { label: 'LGPD', href: '/lgpd' },
              ].map(l => (
                <li key={l.label}><a href={l.href} className="hover:text-white transition-colors text-xs">{l.label}</a></li>
              ))}
              <li>
                <button
                  type="button"
                  onClick={abrirConfiguracoesCookies}
                  className="text-xs hover:text-white transition-colors text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
                >
                  Configurações de cookies
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="border-t border-white/5 pt-8 flex flex-col md:flex-row items-center justify-between gap-4">
          <p className="text-xs tracking-wide">© 2026 DespachanteWebrex. Todos os direitos reservados.</p>
          <p className="text-xs text-slate-600">
            Webexprex Technology · CNPJ {EMPRESA.cnpj} · {EMPRESA.cidade}/{EMPRESA.uf} ·{' '}
            <a
              href={EMPRESA.whatsapp_link}
              target="_blank"
              rel="noopener noreferrer"
              className="underline underline-offset-2 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 rounded"
            >
              WhatsApp {EMPRESA.whatsapp_exibicao}
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
}