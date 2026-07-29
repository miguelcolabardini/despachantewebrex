import { useState, useMemo, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Search, FileText, Users, X } from 'lucide-react';
import StatusBadge from '@/components/shared/StatusBadge';

export default function GlobalSearch() {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  const { data: processos = [] } = useQuery({ queryKey: ['processos'], queryFn: () => base44.entities.Processo.list('-created_date', 500) });
  const { data: clientes = [] } = useQuery({ queryKey: ['clientes'], queryFn: () => base44.entities.Cliente.list() });

  useEffect(() => {
    function handleClick(e) {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const resultados = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return { processos: [], clientes: [] };
    const qp = q.replace(/^#/, '');

    const matchId = (id, str) => {
      if (!id) return false;
      return id.toLowerCase().includes(str);
    };

    const procs = processos.filter(p => {
      const nomeCliente = clientes.find(c => c.id === p.cliente_id)?.nome || p.nome_cliente || '';
      const numero = (p.numero || '').toLowerCase();
      return (
        numero.includes(qp) ||
        matchId(p.id, qp) ||
        matchId(p.servico_id, qp) ||
        (p.nome_cliente || '').toLowerCase().includes(q) ||
        nomeCliente.toLowerCase().includes(q) ||
        (p.placa_veiculo || '').toLowerCase().replace('-', '').includes(qp.replace('-', ''))
      );
    }).slice(0, 5);

    const cli = clientes.filter(c =>
      (c.nome || '').toLowerCase().includes(q) ||
      matchId(c.id, qp) ||
      (c.cpf_cnpj || '').toLowerCase().replace(/\D/g, '').includes(q.replace(/\D/g, '')) ||
      (c.email || '').toLowerCase().includes(q) ||
      (c.telefone || '').toLowerCase().replace(/\D/g, '').includes(q.replace(/\D/g, ''))
    ).slice(0, 5);

    return { processos: procs, clientes: cli };
  }, [query, processos, clientes]);

  const total = resultados.processos.length + resultados.clientes.length;

  function goto(path) {
    setQuery('');
    setOpen(false);
    navigate(path);
  }

  return (
    <div ref={ref} className="relative w-full max-w-xl">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
        <input
          value={query}
          onChange={(e) => { setQuery(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          placeholder="Buscar processo ou cliente por nome, CPF, placa ou ID..."
          className="w-full h-11 pl-10 pr-9 text-sm bg-card border border-border rounded-xl shadow-sm focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary transition-all"
        />
        {query && (
          <button
            onClick={() => { setQuery(''); setOpen(false); }}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {open && query.trim() && (
        <div className="absolute z-50 mt-2 w-full bg-popover border border-border rounded-xl shadow-premium-lg overflow-hidden max-h-[60vh] overflow-y-auto scrollbar-thin">
          {total === 0 ? (
            <div className="p-6 text-center">
              <p className="text-sm text-muted-foreground">Nenhum resultado para "{query}"</p>
              <p className="text-xs text-muted-foreground mt-1">Tente buscar por nome, CPF/CNPJ, placa, número ou ID.</p>
            </div>
          ) : (
            <div className="py-1">
              {resultados.processos.length > 0 && (
                <>
                  <p className="px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Processos</p>
                  {resultados.processos.map(p => {
                    const nomeCliente = clientes.find(c => c.id === p.cliente_id)?.nome || p.nome_cliente || 'Sem cliente';
                    return (
                      <button
                        key={p.id}
                        onClick={() => goto(`/app/processos/${p.id}`)}
                        className="w-full flex items-center gap-3 px-3 py-2.5 hover:bg-accent transition-colors text-left"
                      >
                        <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                          <FileText className="w-4 h-4 text-primary" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-foreground truncate">
                            #{p.numero || p.id.slice(-6).toUpperCase()} · {nomeCliente}
                          </p>
                          {p.placa_veiculo && (
                            <p className="text-xs text-muted-foreground truncate">{p.placa_veiculo}</p>
                          )}
                        </div>
                        <StatusBadge status={p.status} />
                      </button>
                    );
                  })}
                </>
              )}
              {resultados.clientes.length > 0 && (
                <>
                  <div className="px-3 py-1.5 mt-1 border-t border-border">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Clientes</p>
                  </div>
                  {resultados.clientes.map(c => (
                    <button
                      key={c.id}
                      onClick={() => goto(`/app/clientes/${c.id}`)}
                      className="w-full flex items-center gap-3 px-3 py-2.5 hover:bg-accent transition-colors text-left"
                    >
                      <div className="w-8 h-8 rounded-full bg-highlight/10 flex items-center justify-center flex-shrink-0">
                        <Users className="w-4 h-4 text-highlight" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-foreground truncate">{c.nome}</p>
                        <p className="text-xs text-muted-foreground truncate">
                          {c.cpf_cnpj ? `${c.cpf_cnpj} · ` : ''}{c.email || c.telefone || ''}
                        </p>
                      </div>
                    </button>
                  ))}
                </>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}