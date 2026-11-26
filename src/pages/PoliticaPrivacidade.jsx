import InfoPageLayout from '@/components/landing/InfoPageLayout';

const H2 = 'text-lg font-bold text-white pt-6';

export default function PoliticaPrivacidade() {
  return (
    <InfoPageLayout title="Política de" highlight="Privacidade">
      <p className="text-slate-500 text-sm">Documento em vigor durante a fase de acesso antecipado da plataforma.</p>

      <h2 className={H2}>Dados que coletamos</h2>
      <p>
        Na inscrição do acesso antecipado: nome, e-mail, telefone e CPF/CNPJ. No uso da plataforma: os dados que você
        cadastra como despachante — dados dos seus clientes (nome, contatos, documentos, veículos e processos),
        cobranças e documentos vinculados aos processos — além de informações técnicas básicas de acesso
        (autenticação e uso do sistema).
      </p>

      <h2 className={H2}>Finalidade do uso</h2>
      <p>
        Os dados são usados exclusivamente para: fornecer o serviço contratado (gestão de processos, clientes,
        financeiro, documentos e portal do cliente); autenticar o acesso à sua conta; enviar avisos do próprio
        sistema (como notificações de processos e cobranças que você configura) e comunicações sobre o acesso
        antecipado. Não vendemos dados a terceiros.
      </p>

      <h2 className={H2}>Armazenamento e segurança</h2>
      <p>
        Os dados ficam armazenados na infraestrutura da plataforma, com acesso restrito a quem precisa dele para
        operar o serviço. Cada empresa (despachante) acessa apenas os seus próprios dados — os registros de uma
        empresa não ficam visíveis para outras.
      </p>

      <h2 className={H2}>Seus direitos</h2>
      <p>
        Nos termos da LGPD, você pode solicitar: acesso aos seus dados; correção de dados incompletos ou
        incorretos; exclusão dos seus dados; e informações sobre com quais finalidades eles são tratados.
      </p>

      <h2 className={H2}>Contato</h2>
      <p>
        Para exercer qualquer um desses direitos, escreva para{' '}
        <span className="text-white">webexprextechnology@gmail.com</span> e atenderemos o pedido.
      </p>
    </InfoPageLayout>
  );
}