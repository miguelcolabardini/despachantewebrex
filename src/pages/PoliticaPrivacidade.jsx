import { Link } from 'react-router-dom';
import InfoPageLayout from '@/components/landing/InfoPageLayout';

const H2 = 'text-lg font-bold text-white pt-6';

export default function PoliticaPrivacidade() {
  return (
    <InfoPageLayout title="Política de" highlight="Privacidade">
      <p className="text-slate-500 text-sm">Última atualização: 08/12/2026</p>

      <h2 className={H2}>Quem somos</h2>
      <p>
        O DespachanteWebrex é um produto da Webexprex Technology, nome empresarial 70.329.305 GABRIEL MOIA
        TEIXEIRA, inscrita no CNPJ 70.329.305/0001-27, microempresa individual (MEI) com sede em Andradas/MG.
        Para assuntos de privacidade, o contato é webexprextechnology@gmail.com.
      </p>
      <p>
        A Webexprex Technology é controladora dos dados da conta do despachante (cadastro, acesso e uso da
        plataforma). Os dados dos clientes do despachante que são cadastrados na plataforma pertencem ao
        despachante, que é o controlador desses dados; a Webexprex Technology atua como operadora, tratando esses
        dados apenas conforme as instruções do despachante e para fornecer o serviço.
      </p>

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

      <h2 className={H2}>Integração com Google Drive</h2>
      <p>
        A integração com o Google Drive é opcional e só funciona se você conectar a sua própria conta Google. Ao
        conectar, o DespachanteWebrex usa o escopo <span className="text-white">drive.file</span>, que dá acesso
        apenas aos arquivos que você mesmo envia ou escolhe por meio do DespachanteWebrex — e não a todo o seu
        Google Drive.
      </p>
      <p>
        A finalidade é armazenar e compartilhar os documentos dos processos. Você pode revogar o acesso a qualquer
        momento em{' '}
        <a href="https://myaccount.google.com/permissions" target="_blank" rel="noopener noreferrer" className="text-white underline">
          myaccount.google.com/permissions
        </a>
        .
      </p>
      <p>
        O uso e a transferência, para qualquer outro aplicativo, de informações recebidas das APIs do Google
        respeitarão a Política de Dados do Usuário dos Serviços de API do Google (Google API Services User Data
        Policy), incluindo os requisitos de Uso Limitado.
      </p>
      <p>
        Não vendemos dados obtidos do Google, não os usamos para publicidade e não os transferimos a terceiros,
        exceto para operar o serviço ou por obrigação legal.
      </p>

      <h2 className={H2}>Inteligência artificial</h2>
      <p>
        Os recursos de inteligência artificial (assistente e geração de textos) enviam o conteúdo que você digita a
        provedores de IA contratados por meio da plataforma, apenas para gerar a resposta solicitada. Recomendamos
        não inserir dados sensíveis sem necessidade.
      </p>

      <h2 className={H2}>Com quem compartilhamos</h2>
      <p>Compartilhamos dados apenas com os fornecedores necessários para o serviço funcionar:</p>
      <ul className="list-disc pl-6 space-y-1">
        <li>Base44 — hospedagem e infraestrutura da plataforma;</li>
        <li>Google — Google Drive e login com Google, quando usados;</li>
        <li>Stripe — processamento de pagamentos, quando a cobrança estiver ativa;</li>
        <li>Provedores de e-mail e WhatsApp — somente quando você ativa esses envios.</li>
      </ul>
      <p>Não vendemos dados pessoais.</p>

      <h2 className={H2}>Retenção e exclusão</h2>
      <p>
        Os dados são mantidos enquanto a sua conta estiver ativa. Após o encerramento da conta ou um pedido de
        exclusão, eles são apagados em até 30 dias, exceto o que a lei exigir guardar (por exemplo, registros
        fiscais e de pagamento). Quando você exclui um documento, o vínculo com ele na plataforma e os links de
        compartilhamento são revogados.
      </p>

      <h2 className={H2}>Seus direitos</h2>
      <p>
        Nos termos da LGPD, você pode solicitar: acesso aos seus dados; correção de dados incompletos ou
        incorretos; exclusão dos seus dados; e informações sobre com quais finalidades eles são tratados.
      </p>

      <h2 className={H2}>Cookies</h2>
      <p>
        Usamos cookies e armazenamento local para manter você conectado e para o funcionamento da plataforma. Veja os
        detalhes na página de{' '}
        <Link to="/cookies" className="text-white underline">Cookies</Link>.
      </p>

      <h2 className={H2}>Contato</h2>
      <p>
        Para exercer qualquer um desses direitos, escreva para{' '}
        <span className="text-white">webexprextechnology@gmail.com</span> e atenderemos o pedido.
      </p>
    </InfoPageLayout>
  );
}