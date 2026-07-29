import { useState, useMemo, useRef, useEffect } from 'react';
import { Search, User, X, ChevronDown } from 'lucide-react';

export default function BuscaClienteAvancada({ clientes = [], value, onChange, error }) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  const selecionado = clientes.find(c => c.id === value);

  useEffect(() => {
    function handleClick(e) {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const filtrados = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return clientes.slice(0, 8);
    const qDigits = q.replace(/\D/g, '');
    return clientes.filter(c =>
      (c.nome || '').toLowerCase().includes(q) ||
      (c.email || '').toLowerCase().includes(q) ||
      (c.telefone || '').toLowerCase().includes(q) ||
      (c.cpf_cnpj || '').toLowerCase().includes(q) ||
      (qDigits && (c.cpf_cnpj || '').replace(/\D/g, '').includes(qDigits)) ||
      (qDigits && (c.telefone || '').replace(/\D/g, '').includes(qDigits))
    ).slice(0, 30);
  }, [query, clientes]);

  function selecionar(c) {
    onChange(c.id);
    setOpen(false);
    setQuery('');
  }

  function limpar() {
    onChange('');
    setQuery('');
  }

  return (
    <div ref={ref} className="relative">
      {selecionado ? (
        <div className={`flex items-center gap-3 h-11 px-3 rounded-lg border ${error ? 'border-destructive' : 'border-input'} bg-card`}>
          <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
            <User className="w-4 h-4 text-primary" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-foreground truncate">{selecionado.nome}</p>
            <p className="text-xs text-muted-foreground truncate">
              {selecionado.cpf_cnpj || selecionado.email || selecionado.telefone || 'Sem contato'}
            </p>
          </div>
          <button
            type="button"
            onClick={limpar}
            className="text-muted-foreground hover:text-destructive flex-shrink-0"
            title="Trocar cliente"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
          <input
            value={query}
            onChange={(e) => { setQuery(e.target.value); setOpen(true); }}
            onFocus={() => setOpen(true)}
            placeholder="Buscar cliente por nome, CPF/CNPJ, e-mail ou telefone..."
            className={`w-full h-11 pl-10 pr-9 text-sm bg-card border rounded-lg focus:outline-none focus:ring-1 focus:ring-ring transition-all ${error ? 'border-destructive' : 'border-input'}`}
          />
          <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
        </div>
      )}

      {open && !selecionado && (
        <div className="absolute z-50 mt-1 w-full bg-popover border border-border rounded-lg shadow-premium-lg overflow-hidden max-h-72 overflow-y-auto scrollbar-thin">
          {filtrados.length === 0 ? (
            <div className="p-4 text-center">
              <p className="text-sm text-muted-foreground">Nenhum cliente encontrado.</p>
              <p className="text-xs text-muted-foreground mt-1">
                {query ? 'Cadastre o cliente na página de Clientes.' : 'Comece a digitar para buscar.'}
              </p>
            </div>
          ) : (
            <div className="py-1">
              {!query && (
                <p className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Clientes recentes</p>
              )}
              {filtrados.map(c => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => selecionar(c)}
                  className="w-full flex items-center gap-3 px-3 py-2.5 hover:bg-accent transition-colors text-left"
                >
                  <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                    <User className="w-4 h-4 text-primary" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-foreground truncate">{c.nome}</p>
                    <p className="text-xs text-muted-foreground truncate">
                      {c.cpf_cnpj ? `${c.cpf_cnpj} · ` : ''}{c.email || c.telefone || 'Sem contato'}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}