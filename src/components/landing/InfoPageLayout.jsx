import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import LogoWebrex from '@/components/shared/LogoWebrex';

export default function InfoPageLayout({ title, highlight, children }) {
  return (
    <div className="min-h-screen bg-[#030810] text-white overflow-x-hidden">
      <nav className="border-b border-white/5 bg-[#050d1a]/95 backdrop-blur">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex items-center justify-between gap-3 h-16">
          <Link to="/" className="flex items-center gap-2.5 min-w-0">
            <LogoWebrex className="h-8 w-auto shrink-0" />
            <span className="font-black text-base sm:text-lg tracking-tight truncate">DespachanteWebrex</span>
          </Link>
          <Link to="/" className="shrink-0">
            <Button variant="ghost" className="text-slate-400 hover:text-white text-xs h-11">← Voltar</Button>
          </Link>
        </div>
      </nav>
      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-12 sm:py-16 md:py-20">
        <h1 className="text-3xl sm:text-4xl md:text-5xl font-black tracking-tight mb-8 sm:mb-10 break-words">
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