import { Link } from 'react-router-dom';
import InfoPageLayout from '@/components/landing/InfoPageLayout';
import FornecedorRodape from '@/components/legal/FornecedorRodape';
import { EMPRESA, ATUALIZADO_EM, CONTATO_PRIVACIDADE } from '@/lib/empresa-legal';

const H2 = 'text-lg font-bold text-white pt-6';
const LINK = 'text-white underline underline-offset-2 hover:text-red-400';

export default function PoliticaPrivacidade() {
  return (
    <InfoPageLayout title="Política de" highlight="Privacidade">
      <p className="text-slate-500 text-sm">Última atualização: {ATUALIZADO_EM}</p>

      <h2 className={H2}>1. Quem somos</h2>
      <p>
        O {EMPRESA.nome_fantasia} é operado por {EMPRESA.razao_social}, inscrita no CNPJ {EMPRESA.cnpj},
        com sede em {EMPRESA.cidade}/{EMPRESA.uf}, site {EMPRESA.site}.
      </p>
      <p>
        O encarregado pelo tratamento de dados pessoais (DPO) pode ser contatado pelo e-mail{' '}
        <span className="text-white">{CONTATO_PRIVACIDADE}</span>.
      </p>

      <h2 className={H2}>2. Nossos papéis na LGPD</h2>
      <p>
        Para os dados dos clientes finais dos despachantes (clientes, veículos, processos e documentos
        cadastrados na plataforma), o despachante é o controlador e o {EMPRESA.nome_fantasia} atua como
        operador, tratando esses dados apenas conforme as instruções do despachante e para fornecer o
        serviço.
      </p>
      <p>
        Para os dados da conta do próprio despachante (cadastro, acesso, cobrança e uso da plataforma),
        o {EMPRESA.nome_fantasia} é o controlador.
      </p>

      <h2 className={H2}>3. Quais dados coletamos</h2>
      <ul className="list-disc pl-6 space-y-1">
        <li>Cadastro: nome, nome da empresa, e-mail, telefone e CPF ou CNPJ.</li>
        <li>Dados de veículos e processos: placa, RENAVAM, chassi, marca, modelo, ano e serviços contratados.</li>
        <li>Documentos enviados: arquivos que o despachante anexa aos processos.</li>
        <li>Dados de pagamento: processados pelo Stripe. Não armazenamos número de cartão.</li>
        <li>Logs de acesso e de auditoria: data, hora e ação executada no sistema.</li>
        <li>Cookies e armazenamento local, conforme a Política de Cookies.</li>
      </ul>

      <h2 className={H2}>4. Para que usamos cada dado e a base legal</h2>
      <div className="overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0">
        <table className="w-full min-w-[620px] text-sm">
          <thead>
            <tr className="border-b border-white/10 text-left text-xs uppercase tracking-wide text-slate-500">
              <th className="py-2 pr-4 font-medium">Finalidade</th>
              <th className="py-2 pr-4 font-medium">Dados usados</th>
              <th className="py-2 font-medium">Base legal (LGPD, art. 7)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            <tr>
              <td className="py-2.5 pr-4">Fornecer o serviço contratado e o portal do cliente</td>
              <td className="py-2.5 pr-4">Cadastro, clientes, veículos, processos, documentos</td>
              <td className="py-2.5">Execução de contrato (art. 7, V)</td>
            </tr>
            <tr>
              <td className="py-2.5 pr-4">Cobrança das assinaturas e emissão de recibos</td>
              <td className="py-2.5 pr-4">Nome, e-mail, CPF/CNPJ, dados de cobrança</td>
              <td className="py-2.5">Execução de contrato e obrigação legal (art. 7, V e II)</td>
            </tr>
            <tr>
              <td className="py-2.5 pr-4">Autenticação, segurança e prevenção a fraude</td>
              <td className="py-2.5 pr-4">E-mail, logs de acesso, endereço IP</td>
              <td className="py-2.5">Legítimo interesse (art. 7, IX) e obrigação legal</td>
            </tr>
            <tr>
              <td className="py-2.5 pr-4">Comunicações sobre a conta e o acesso antecipado</td>
              <td className="py-2.5 pr-4">Nome, e-mail, telefone</td>
              <td className="py-2.5">Execução de contrato e consentimento (art. 7, I)</td>
            </tr>
            <tr>
              <td className="py-2.5 pr-4">Cookies não essenciais (estatística e marketing)</td>
              <td className="py-2.5 pr-4">Dados de navegação</td>
              <td className="py-2.5">Consentimento (art. 7, I)</td>
            </tr>
          </tbody>
        </table>
      </div>

      <h2 className={H2}>5. Com quem compartilhamos</h2>
      <ul className="list-disc pl-6 space-y-1">
        <li>Stripe: processamento de pagamentos das assinaturas.</li>
        <li>Google Drive: somente se o próprio despachante conectar a conta dele.</li>
        <li>Base44: hospedagem, banco de dados e envio de e-mails da plataforma.</li>
        <li>Autoridades públicas: quando exigido por lei ou ordem judicial.</li>
      </ul>
      <p>
        Não vendemos dados pessoais. Alguns desses fornecedores tratam dados fora do Brasil
        (transferência internacional). Nesses casos adotamos salvaguardas contratuais e técnicas
        oferecidas pelos fornecedores, que limitam o tratamento às finalidades do serviço e mantêm
        medidas de segurança compatíveis com a LGPD.
      </p>

      <h2 className={H2}>6. Por quanto tempo guardamos</h2>
      <ul className="list-disc pl-6 space-y-1">
        <li>Dados da conta: enquanto a conta estiver ativa.</li>
        <li>Após a exclusão da conta: até 30 dias, para conclusão de backups.</li>
        <li>Dados fiscais e de cobrança: 5 anos, por obrigação legal.</li>
        <li>Logs de segurança: 6 meses, conforme o art. 15 do Marco Civil da Internet.</li>
      </ul>

      <h2 className={H2}>7. Direitos do titular</h2>
      <p>Nos termos do art. 18 da LGPD, você pode solicitar:</p>
      <ul className="list-disc pl-6 space-y-1">
        <li>confirmação da existência de tratamento;</li>
        <li>acesso aos dados;</li>
        <li>correção de dados incompletos, inexatos ou desatualizados;</li>
        <li>anonimização, bloqueio ou eliminação de dados desnecessários ou excessivos;</li>
        <li>portabilidade dos dados;</li>
        <li>eliminação dos dados tratados com consentimento;</li>
        <li>informação sobre com quem compartilhamos os dados;</li>
        <li>revogação do consentimento.</li>
      </ul>
      <p>O prazo de resposta é de até 15 dias contados do recebimento do pedido.</p>

      <h2 className={H2}>8. Segurança</h2>
      <p>
        Adotamos criptografia em trânsito, isolamento dos dados por empresa (cada despachante acessa
        somente os seus próprios registros), controle de acesso por perfil e registro de auditoria das
        ações sensíveis. Nenhum sistema é totalmente imune a falhas; por isso mantemos essas camadas em
        revisão contínua.
      </p>

      <h2 className={H2}>9. Cookies</h2>
      <p>
        Usamos apenas cookies e armazenamento local necessários para o funcionamento da plataforma, além
        do registro da sua escolha de consentimento. O detalhamento está na{' '}
        <Link to="/politica-de-cookies" className={LINK}>
          Política de Cookies
        </Link>
        .
      </p>

      <h2 className={H2}>10. Incidentes de segurança</h2>
      <p>
        Em caso de incidente que possa acarretar risco ou dano relevante aos titulares, comunicaremos a
        Autoridade Nacional de Proteção de Dados (ANPD) e os titulares afetados, nos termos da LGPD,
        informando a natureza dos dados afetados, os titulares envolvidos, as medidas técnicas e de
        segurança adotadas e os riscos relacionados.
      </p>

      <h2 className={H2}>11. Menores de idade</h2>
      <p>
        O serviço é destinado a maiores de 18 anos. Não coletamos intencionalmente dados de crianças ou
        adolescentes. Se identificarmos esse tipo de dado, ele será eliminado.
      </p>

      <h2 className={H2}>12. Alterações desta política</h2>
      <p>
        Podemos atualizar esta política para refletir mudanças no serviço ou na legislação. Alterações
        relevantes serão comunicadas na plataforma ou por e-mail. A versão vigente é a {ATUALIZADO_EM}.
      </p>

      <h2 className={H2}>13. Como exercer seus direitos</h2>
      <p>
        Use o formulário em{' '}
        <Link to="/lgpd" className={LINK}>
          /lgpd
        </Link>{' '}
        ou escreva para <span className="text-white">{CONTATO_PRIVACIDADE}</span>. Você recebe um
        protocolo e a resposta em até 15 dias.
      </p>

      <FornecedorRodape />
    </InfoPageLayout>
  );
}