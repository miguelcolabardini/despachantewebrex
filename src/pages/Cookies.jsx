import InfoPageLayout from '@/components/landing/InfoPageLayout';
import FornecedorRodape from '@/components/legal/FornecedorRodape';
import { abrirConfiguracoesCookies } from '@/lib/consentimento';
import { ATUALIZADO_EM } from '@/lib/empresa-legal';

const H2 = 'text-lg font-bold text-white pt-6';

const ARMAZENAMENTOS = [
  {
    nome: 'base44_access_token',
    onde: 'localStorage',
    finalidade: 'Mantém você autenticado entre as páginas da plataforma.',
    categoria: 'Essencial',
    duracao: 'Até sair da conta ou o token expirar',
  },
  {
    nome: 'base44_app_id, base44_functions_version, base44_app_base_url',
    onde: 'localStorage',
    finalidade: 'Configuração técnica necessária para o aplicativo carregar e chamar o servidor.',
    categoria: 'Essencial',
    duracao: 'Até limpar os dados do navegador',
  },
  {
    nome: 'app-mfa-pkce:{appId}',
    onde: 'sessionStorage',
    finalidade: 'Verificação em duas etapas durante a autenticação.',
    categoria: 'Essencial',
    duracao: 'Até fechar o navegador',
  },
  {
    nome: 'dw_consentimento_cookies',
    onde: 'localStorage',
    finalidade: 'Registra a sua escolha de cookies, com data e versão do consentimento.',
    categoria: 'Preferências',
    duracao: 'Até você alterar a escolha ou limpar o navegador',
  },
  {
    nome: 'portal-cliente-v1 (Cache Storage)',
    onde: 'Service Worker',
    finalidade: 'Permite receber as notificações push do Portal do Cliente.',
    categoria: 'Essencial',
    duracao: 'Até o service worker ser atualizado ou removido',
  },
];

export default function Cookies() {
  return (
    <InfoPageLayout title="Política de" highlight="Cookies">
      <p className="text-slate-500 text-sm">Última atualização: {ATUALIZADO_EM}</p>

      <p>
        Cookies e armazenamento local são arquivos que o site guarda no seu navegador. Abaixo está a
        lista exata do que o DespachanteWebrex utiliza hoje. Não usamos Google Analytics, Meta Pixel nem
        qualquer script de terceiros para rastreamento.
      </p>

      <div className="overflow-x-auto pt-4 -mx-4 px-4 sm:mx-0 sm:px-0">
        <table className="w-full min-w-[640px] text-sm">
          <thead>
            <tr className="border-b border-white/10 text-left text-xs uppercase tracking-wide text-slate-500">
              <th className="py-2 pr-4 font-medium">Nome</th>
              <th className="py-2 pr-4 font-medium">Onde</th>
              <th className="py-2 pr-4 font-medium">Finalidade</th>
              <th className="py-2 pr-4 font-medium">Categoria</th>
              <th className="py-2 font-medium">Duração</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {ARMAZENAMENTOS.map((item) => (
              <tr key={item.nome}>
                <td className="py-2.5 pr-4 font-mono text-xs text-white min-w-[150px] break-words">{item.nome}</td>
                <td className="py-2.5 pr-4 text-slate-400">{item.onde}</td>
                <td className="py-2.5 pr-4">{item.finalidade}</td>
                <td className="py-2.5 pr-4">{item.categoria}</td>
                <td className="py-2.5 text-slate-400">{item.duracao}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 className={H2}>Categorias</h2>
      <ul className="list-disc pl-6 space-y-1">
        <li>
          <span className="text-white">Essenciais</span>: necessários para login e funcionamento. Não
          podem ser desativados.
        </li>
        <li>
          <span className="text-white">Preferências</span>: guardam escolhas suas, como o consentimento.
        </li>
        <li>
          <span className="text-white">Estatística</span>: nenhuma ferramenta ativa hoje.
        </li>
        <li>
          <span className="text-white">Marketing</span>: nenhuma ferramenta ativa hoje.
        </li>
      </ul>

      <h2 className={H2}>Como mudar sua escolha</h2>
      <p>
        Você pode revisar o consentimento a qualquer momento. Também é possível limpar ou bloquear
        cookies nas configurações do navegador; sem os essenciais, não é possível entrar na plataforma.
      </p>
      <button
        type="button"
        onClick={abrirConfiguracoesCookies}
        className="mt-2 inline-flex h-11 items-center justify-center rounded-md border border-white/25 bg-white/5 px-4 text-sm font-semibold text-white hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
      >
        Configurações de cookies
      </button>

      <FornecedorRodape />
    </InfoPageLayout>
  );
}