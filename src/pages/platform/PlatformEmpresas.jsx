import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Search, ArrowUpDown } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import SemDados from '@/components/platform/SemDados';
import StatusEmpresa from '@/components/platform/StatusEmpresa';
import { dataCurta, haQuantoTempo } from '@/utils/formatoPlataforma';

const NOMES_PLANO = { start: 'Start', pro: 'Pro', premium: 'Premium' };

const COLUNAS = [
  { key: 'nome', label: 'Empresa' },
  { key: 'plano', label: 'Plano' },
  { key: 'status', label: 'Status' },
  { key: 'ultimo_acesso', label: 'Último acesso' },
  { key: 'usuarios', label: 'Usuários', numerica: true },
  { key: 'processos_mes', label: 'Processos no mês', numerica: true },
  { key: 'creditos_mes', label: 'Créditos no mês', numerica: true },
];

export default function PlatformEmpresas() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();

  const busca = params.get('busca') || '';
  const plano = params.get('plano') || 'todos';
  const status = params.get('status') || 'todos';
  const ordenar = params.get('ordenar') || 'nome';
  const direcao = params.get('direcao') || 'asc';

  const [texto, setTexto] = useState(busca);

  useEffect(() => {
    setTexto(busca);
  }, [busca]);

  useEffect(() => {
    if (texto === busca) return;
    const timer = setTimeout(() => {
      const proximos = new URLSearchParams(params);
      if (texto) proximos.set('busca', texto);
      else proximos.delete('busca');
      setParams(proximos, { replace: true });
    }, 300);
    return () => clearTimeout(timer);
  }, [texto, busca, params, setParams]);

  const atualizar = (chave, valor) => {
    const proximos = new URLSearchParams(params);
    if (!valor || valor === 'todos') proximos.delete(chave);
    else proximos.set(chave, valor);
    setParams(proximos, { replace: true });
  };

  const alternarOrdem = (coluna) => {
    const proximos = new URLSearchParams(params);
    if (ordenar === coluna) proximos.set('direcao', direcao === 'asc' ? 'desc' : 'asc');
    else {
      proximos.set('ordenar', coluna);
      proximos.set('direcao', coluna === 'nome' || coluna === 'plano' || coluna === 'status' ? 'asc' : 'desc');
    }
    setParams(proximos, { replace: true });
  };

  const { data, isLoading } = useQuery({
    queryKey: ['platform_empresas', busca, plano, status, ordenar, direcao],
    queryFn: async () => {
      const res = await base44.functions.invoke('platformEmpresas', { busca, plano, status, ordenar, direcao });
      return res.data;
    },
    staleTime: 30000,
  });

  const empresas = data?.empresas || [];
  const resumo = data?.resumo || { total: 0, teste: 0, ativo: 0, bloqueado: 0, cancelado: 0 };

  return (
    <div className="mx-auto max-w-7xl p-4 sm:p-6">
      <header className="mb-6">
        <h1 className="text-xl font-semibold text-foreground sm:text-2xl">Empresas</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {resumo.total} na plataforma · {resumo.ativo} ativas · {resumo.teste} em teste · {resumo.bloqueado} bloqueadas ·{' '}
          {resumo.cancelado} canceladas
        </p>
      </header>

      <div className="mb-4 flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            placeholder="Buscar por empresa, e-mail do dono ou ID"
            aria-label="Buscar empresas"
            className="h-10 w-full rounded-md border border-input bg-card pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </div>

        <select
          value={plano}
          onChange={(e) => atualizar('plano', e.target.value)}
          aria-label="Filtrar por plano"
          className="h-10 rounded-md border border-input bg-card px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <option value="todos">Todos os planos</option>
          <option value="start">Start</option>
          <option value="pro">Pro</option>
          <option value="premium">Premium</option>
        </select>

        <select
          value={status}
          onChange={(e) => atualizar('status', e.target.value)}
          aria-label="Filtrar por status"
          className="h-10 rounded-md border border-input bg-card px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <option value="todos">Todos os status</option>
          <option value="teste">Em teste</option>
          <option value="ativo">Ativo</option>
          <option value="bloqueado">Bloqueado</option>
          <option value="cancelado">Cancelado</option>
        </select>
      </div>

      <div className="overflow-hidden rounded-xl border border-border bg-card">
        {isLoading ? (
          <div className="flex h-40 items-center justify-center">
            <div className="h-6 w-6 animate-spin rounded-full border-4 border-primary/20 border-t-primary" />
          </div>
        ) : empresas.length === 0 ? (
          <SemDados texto="Nenhuma empresa com esses filtros." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                  {COLUNAS.map((coluna) => (
                    <th key={coluna.key} className={`px-4 py-3 font-medium ${coluna.numerica ? 'text-right' : ''}`}>
                      <button
                        onClick={() => alternarOrdem(coluna.key)}
                        className={`inline-flex items-center gap-1 rounded hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                          ordenar === coluna.key ? 'text-foreground' : ''
                        }`}
                      >
                        {coluna.label}
                        <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {empresas.map((empresa) => (
                  <tr
                    key={empresa.empresa_id}
                    onClick={() => navigate(`/platform/empresas/${empresa.empresa_id}`)}
                    className="cursor-pointer hover:bg-muted/50"
                  >
                    <td className="px-4 py-3">
                      <p className="font-medium text-foreground">{empresa.nome_empresa}</p>
                      <p className="text-xs text-muted-foreground">{empresa.email_dono}</p>
                    </td>
                    <td className="px-4 py-3 text-foreground">{NOMES_PLANO[empresa.plano] || empresa.plano}</td>
                    <td className="px-4 py-3">
                      <StatusEmpresa status={empresa.status} />
                    </td>
                    <td className="px-4 py-3 text-foreground">
                      {dataCurta(empresa.ultimo_acesso)}
                      <span className="ml-1 text-xs text-muted-foreground">({haQuantoTempo(empresa.ultimo_acesso)})</span>
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-foreground">{empresa.usuarios}</td>
                    <td className="px-4 py-3 text-right tabular-nums text-foreground">{empresa.processos_mes}</td>
                    <td className="px-4 py-3 text-right tabular-nums text-foreground">{empresa.creditos_mes}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <p className="mt-3 text-xs text-muted-foreground">
        O painel mostra apenas contagens por empresa. CPF, telefone, e-mail de cliente, placas e documentos não são
        enviados para esta tela.
      </p>
    </div>
  );
}