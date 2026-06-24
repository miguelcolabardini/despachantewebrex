import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Menu, X, Zap } from 'lucide-react';

const links = [
  { label: 'Funcionalidades', href: '#funcionalidades' },
  { label: 'Como Funciona', href: '#como-funciona' },
  { label: 'Planos', href: '#planos' },
  { label: 'Sobre', href: '/sobre' },
  { label: 'Contato', href: '/contato' },
  { label: 'Portal', href: '/portal' },
];

export default function LandingNavbar() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', onScroll);
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <nav className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
      scrolled ? 'bg-[#050d1a]/95 backdrop-blur border-b border-white/5 shadow-xl' : 'bg-transparent'
    }`}>
      <div className="max-w-7xl mx-auto px-6 flex items-center justify-between h-16">
        {/* Logo */}
        <div className="flex items-center gap-2.5 cursor-pointer" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
          <div className="h-8 w-8 rounded bg-red-600 flex items-center justify-center">
            <Zap className="h-4 w-4 text-white" />
          </div>
          <span className="font-black text-sm sm:text-lg text-white tracking-tight truncate max-w-[160px] sm:max-w-none">DespachanteWebrex</span>
        </div>

        {/* Desktop links */}
        <div className="hidden md:flex items-center gap-8">
          {links.map(l => (
            <a key={l.href} href={l.href} className="text-xs font-semibold text-slate-400 hover:text-white transition-colors tracking-widest uppercase">
              {l.label}
            </a>
          ))}
        </div>

        {/* Desktop CTA */}
        <div className="hidden md:flex items-center gap-3">
          <Button
            variant="ghost"
            className="text-slate-400 hover:text-white hover:bg-white/5 text-xs font-bold tracking-widest uppercase h-9 px-5"
            onClick={() => navigate('/app')}
          >
            Entrar
          </Button>
          <Button
            className="bg-red-600 hover:bg-red-700 text-white font-bold text-xs px-5 h-9 rounded-none tracking-widest uppercase"
            onClick={() => navigate('/app')}
          >
            Começar Grátis
          </Button>
        </div>

        {/* Mobile */}
        <button className="md:hidden text-white" onClick={() => setOpen(!open)}>
          {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>

      {open && (
        <div className="md:hidden bg-[#050d1a] border-t border-white/5 px-6 py-4 flex flex-col gap-4">
          {links.map(l => (
            <a key={l.href} href={l.href} className="text-slate-400 hover:text-white text-xs tracking-widest uppercase font-semibold" onClick={() => setOpen(false)}>
              {l.label}
            </a>
          ))}
          <div className="flex flex-col gap-2 pt-2 border-t border-white/10">
            <Button variant="outline" className="border-white/15 text-white hover:bg-white/5 w-full text-xs uppercase tracking-widest rounded-none" onClick={() => navigate('/app')}>
              Entrar
            </Button>
            <Button className="bg-red-600 hover:bg-red-700 text-white w-full text-xs uppercase tracking-widest rounded-none font-bold" onClick={() => navigate('/app')}>
              Começar Grátis
            </Button>
          </div>
        </div>
      )}
    </nav>
  );
}