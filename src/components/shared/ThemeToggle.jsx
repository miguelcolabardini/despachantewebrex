import { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import { aplicarTema, salvarTema, temaAtual } from '@/lib/theme';

export default function ThemeToggle({ comTexto = false, className = '' }) {
  const [tema, setTema] = useState(temaAtual);
  const escuro = tema === 'dark';

  useEffect(() => {
    aplicarTema(tema);
  }, [tema]);

  const alternar = () => {
    const novo = escuro ? 'light' : 'dark';
    setTema(novo);
    salvarTema(novo);
  };

  return (
    <button
      type="button"
      onClick={alternar}
      aria-label={escuro ? 'Ativar modo claro' : 'Ativar modo escuro'}
      title={escuro ? 'Modo claro' : 'Modo escuro'}
      className={`flex items-center gap-3 rounded-lg text-sm font-medium transition-colors ${
        comTexto ? 'w-full px-3 py-2.5 text-left' : 'mx-auto h-10 w-10 justify-center'
      } ${className}`}
    >
      {escuro ? (
        <Sun className="w-[18px] h-[18px] flex-shrink-0" />
      ) : (
        <Moon className="w-[18px] h-[18px] flex-shrink-0" />
      )}
      {comTexto && <span className="truncate">{escuro ? 'Modo claro' : 'Modo escuro'}</span>}
    </button>
  );
}