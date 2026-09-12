import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import LogoWebrex from '@/components/shared/LogoWebrex';

export default function InfoPageLayout({ title, highlight, children }) {
  return (
    <div className="min-h-screen bg-[#030810] text-white">
      <nav className="border-b border-white/5 bg-[#050d1a]/95 backdrop-blur">
        <div className="max-w-7xl mx-auto px-6 flex items-center justify-between h-16">
          <Link to="/" className="flex items-center gap-2.5">
            <LogoWebrex className="h-8 w-auto" />
            <span className="font-black text-lg tracking-tight">DespachanteWebrex</span>
          </Link>
          <Link to="/">
            <Button variant="ghost" className="text-slate-400 hover:text-white text-xs">← Voltar</Button>
          </Link>
        </div>
      </nav>
      <main className="max-w-4xl mx-auto px-6 py-16 md:py-20">
        <h1 className="text-4xl md:text-5xl font-black tracking-tight mb-10">
          {title}
          {highlight && (
            <>
              {' '}
              <span className="bg-gradient-to-r from-red-500 to-red-400 bg-clip-text text-transparent">{highlight}</span>
            </>
          )}
        </h1>
        <div className="text-slate-300 leading-relaxed space-y-4">{children}</div>
      </main>
    </div>
  );
}