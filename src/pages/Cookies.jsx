import InfoPageLayout from '@/components/landing/InfoPageLayout';

const H2 = 'text-lg font-bold text-white pt-6';

export default function Cookies() {
  return (
    <InfoPageLayout title="Política de" highlight="Cookies">
      <h2 className={H2}>O que são cookies</h2>
      <p>
        Cookies são pequenos arquivos que os sites salvam no seu navegador para funcionar — por exemplo, para
        lembrar que você está autenticado.
      </p>

      <h2 className={H2}>Cookies que usamos</h2>
      <p>
        O DespachanteWebrex utiliza apenas cookies e dados de sessão essenciais: autenticação (manter você
        logado) e funcionamento básico das páginas. Sem eles, não é possível fazer login nem usar o sistema.
      </p>

      <h2 className={H2}>Rastreamento e publicidade</h2>
      <p>
        Hoje não usamos cookies de rastreamento de terceiros nem de publicidade. Caso isso mude no futuro, esta
        página será atualizada antes de qualquer alteração.
      </p>

      <h2 className={H2}>Gerenciamento</h2>
      <p>
        Você pode limpar ou bloquear cookies a qualquer momento nas configurações do seu navegador. Apenas os
        cookies essenciais são necessários para o funcionamento da plataforma.
      </p>
    </InfoPageLayout>
  );
}