import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import SemDados from '@/components/platform/SemDados';
import { Button } from '@/components/ui/button';
import { dataHora } from '@/utils/formatoPlataforma';
import { baixarPlanilha } from '@/utils/exportarPlanilha';

const CATEGORIAS = [
  { valor: 'todas', rotulo: 'Todas as categorias' },
  { valor: 'acesso', rotulo: 'Acessos' },
  { valor: 'plano', rotulo: 'Alterações de plano' },
  { valor: 'aprovacao', rotulo: 'Aprovações e rejeições' },
  { valor: 'suporte', rotulo: 'Modo suporte' },
  { valor: 'portal', rotulo: 'Portal do cliente' },
  { valor: 'drive', rotulo: 'Links do Drive' },
  { valor: 'convite', rotulo: 'Convites' },
  { valor: 'mfa', rotulo: 'Verificação em duas etapas' },
  { valor: 'stripe', rotulo: 'Stripe' },
  { valor: 'email', rotulo: 'E-mails' },
  { valor: 'lgpd', rotulo: 'LGPD' },
  { valor: 'sistema', rotulo: 'Sistema' },
];

const ROTULOS_CATEGORIA = Object.fromEntries(CATEGORIAS.map((c) => [c.valor, c.rotulo]));

export default function PlatformSeguranca() {
  const [categoria, setCategoria] = useState('todas');
  const [empresaId, setEmpresaId] = useState('');
  const [de, setDe] = useState('');
  const [ate, setAte] = useState('');

  const { data: empresasData } = useQuery({
    queryKey: ['platform_empresas_filtro'],
    queryFn: async () => (await base44.functions.invoke('platformEmpresas', {})).data,
    staleTime: 120000,
  });

  const { data, isLoading } = useQuery({
    queryKey: ['platform_seguranca', categoria, empresaId, de, ate],
    queryFn: async () => {
      const res = await base44.functions.invoke('platformSeguranca', {
        categoria,
        empresa_id: empresaId,
        de,
        ate,
      });
      return res.data;
    },
    staleTime: 30000,
  });

  const eventos = data?.eventos || [];
  const resumo = data?.resumo || {};
  const empresas = empresasData?.empresas || [];

  const empresasPorId = useMemo(
    () => Object.fromEntries(empresas.map((e) => [e.empresa_id, e.nome_empresa])),
    [empresas]
  );

  const exportar = async () => {
    await baixarPlanilha('auditoria-plataforma', [
      {
        nome: 'Auditoria',
        colunas: [
          { header: 'Data e hora', key: 'data', width: 22 },
          { header: 'Categoria', key: 'categoria', width: 24 },
          { header: 'Evento', key: 'acao', width: 26 },
          { header: 'Descrição', key: 'descricao', width: 60 },
          { header: 'Empresa', key: 'empresa', width: 30 },
          { header: 'Responsável', key: 'ator', width: 32 },
        ],
        linhas: eventos.map((e) => ({
          data: dataHora(e.data_hora),
          categoria: ROTULOS_CATEGORIA[e.categoria] || e.categoria,
          acao: e.acao,
          descricao: e.descricao,
          empresa: e.empresa_nome || empresasPorId[e.empresa_id] || '—',
          ator: e.ator,
        })),
      },
    ]);
  };

  return (
    <div className="mx-auto max-w-7xl p-4 sm:p-6">
      <header className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-foreground sm:text-2xl">Segurança</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Registro de acessos, mudanças de plano, aprovações, modo suporte e eventos de risco.
          </p>
        </div>
        <Button variant="outline" onClick={exportar} disabled={eventos.length === 0}>
          <Download className="h-4 w-4" />
          Exportar planilha
        </Button>
      </header>

      <div className="mb-4 flex flex-wrap gap-2">
        {Object.entries(resumo).map(([chave, valor]) => (
          <span key={chave} className="rounded-full border border-border bg-card px-3 py-1 text-xs text-muted-foreground">
            {ROTULOS_CATEGORIA[chave] || chave}: <span className="font-medium text-foreground">{valor}</span>
          </span>
        ))}
      </div>

      <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <select
          value={categoria}
          onChange={(e) => setCategoria(e.target.value)}
          aria-label="Filtrar por ação"
          className="h-10 rounded-md border border-input bg-card px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {CATEGORIAS.map((c) => (
            <option key={c.valor} value={c.valor}>
              {c.rotulo}
            </option>
          ))}
        </select>

        <select
          value={empresaId}
          onChange={(e) => setEmpresaId(e.target.value)}
          aria-label="Filtrar por empresa"
          className="h-10 rounded-md border border-input bg-card px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <option value="">Todas as empresas</option>
          {empresas.map((e) => (
            <option key={e.empresa_id} value={e.empresa_id}>
              {e.nome_empresa}
            </option>
          ))}
        </select>

        <label className="flex items-center gap-2 text-sm text-muted-foreground">
          De
          <input
            type="date"
            value={de}
            onChange={(e) => setDe(e.target.value)}
            className="h-10 flex-1 rounded-md border border-input bg-card px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </label>

        <label className="flex items-center gap-2 text-sm text-muted-foreground">
          Até
          <input
            type="date"
            value={ate}
            onChange={(e) => setAte(e.target.value)}
            className="h-10 flex-1 rounded-md border border-input bg-card px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </label>
      </div>

      <div className="overflow-hidden rounded-xl border border-border bg-card">
        {isLoading ? (
          <div className="flex h-40 items-center justify-center">
            <div className="h-6 w-6 animate-spin rounded-full border-4 border-primary/20 border-t-primary" />
          </div>
        ) : eventos.length === 0 ? (
          <SemDados texto="Nenhum evento no período selecionado." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th className="px-4 py-3 font-medium">Data e hora</th>
                  <th className="px-4 py-3 font-medium">Categoria</th>
                  <th className="px-4 py-3 font-medium">Evento</th>
                  <th className="px-4 py-3 font-medium">Empresa</th>
                  <th className="px-4 py-3 font-medium">Responsável</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {eventos.map((evento) => (
                  <tr key={evento.id}>
                    <td className="whitespace-nowrap px-4 py-3 tabular-nums text-muted-foreground">
                      {dataHora(evento.data_hora)}
                    </td>
                    <td className="px-4 py-3 text-foreground">{ROTULOS_CATEGORIA[evento.categoria] || evento.categoria}</td>
                    <td className="px-4 py-3 text-foreground">{evento.descricao}</td>
                    <td className="px-4 py-3 text-foreground">
                      {evento.empresa_nome || empresasPorId[evento.empresa_id] || '—'}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{evento.ator}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <p className="mt-3 text-xs text-muted-foreground">
        Falhas de login não são registradas pela plataforma de autenticação; os eventos de acesso vêm do registro de
        auditoria, do portal do cliente e das integrações.
      </p>
    </div>
  );
}