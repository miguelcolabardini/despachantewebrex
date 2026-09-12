import InfoPageLayout from '@/components/landing/InfoPageLayout';

const H2 = 'text-lg font-bold text-white pt-6';

export default function Lgpd() {
  return (
    <InfoPageLayout title="LGPD e Proteção de" highlight="Dados">
      <h2 className={H2}>Nosso compromisso</h2>
      <p>
        A WebEsprex, responsável pelo DespachanteWebrex, está comprometida com a Lei Geral de Proteção de Dados
        (Lei nº 13.709/2018). Tratamos os dados cadastrados na plataforma apenas para fornecer o serviço, com
        acesso restrito e isolamento entre as contas de cada empresa.
      </p>

      <h2 className={H2}>Direitos do titular</h2>
      <p>Você tem direito a solicitar, a qualquer momento:</p>
      <ul className="list-disc pl-6 space-y-1">
        <li>Acesso aos seus dados pessoais tratados na plataforma;</li>
        <li>Correção de dados incompletos, inexatos ou desatualizados;</li>
        <li>Exclusão dos seus dados, respeitadas as obrigações legais aplicáveis;</li>
        <li>Informações sobre quais dados existem e com quais finalidades são usados.</li>
      </ul>

      <h2 className={H2}>Como solicitar</h2>
      <p>
        Basta escrever para{' '}
        <span className="text-white">webexprextechnology@gmail.com</span> descrevendo o que você precisa. Vamos
        responder e atender o pedido dentro de um prazo razoável.
      </p>

      <h2 className={H2}>Responsabilidade compartilhada</h2>
      <p>
        Os dados dos clientes cadastrados por cada despachante são inseridos pelo próprio despachante, que é
        responsável por cadastrar apenas clientes com autorização para tratar seus dados.
      </p>
    </InfoPageLayout>
  );
}