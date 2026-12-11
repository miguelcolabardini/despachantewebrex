import { Link } from 'react-router-dom';
import InfoPageLayout from '@/components/landing/InfoPageLayout';
import FornecedorRodape from '@/components/legal/FornecedorRodape';
import {
  PLANOS,
  OFERTA,
  formatarPreco,
  TEXTO_PREMIUM_COM_DESCONTO,
} from '@/lib/planos-config';
import { EMPRESA, ATUALIZADO_EM, CONTATO_PRIVACIDADE } from '@/lib/empresa-legal';

const H2 = 'text-lg font-bold text-white pt-6';
const LINK = 'text-white underline underline-offset-2 hover:text-red-400';

export default function TermosDeUso() {
  return (
    <InfoPageLayout title="Termos de" highlight="Uso">
      <p className="text-slate-500 text-sm">Última atualização: {ATUALIZADO_EM}</p>

      <h2 className={H2}>1. Objeto</h2>
      <p>
        Estes termos regem o uso do {EMPRESA.nome_fantasia}, plataforma de gestão para despachantes de
        veículos, fornecida por {EMPRESA.razao_social}, CNPJ {EMPRESA.cnpj}, com sede em{' '}
        {EMPRESA.cidade}/{EMPRESA.uf}. Ao criar uma conta ou usar o sistema, você concorda com estes
        termos e com a Política de Privacidade.
      </p>

      <h2 className={H2}>2. Cadastro e acesso antecipado</h2>
      <p>
        O ingresso na plataforma ocorre por acesso antecipado, com aprovação manual de cada inscrição.
        Aprovada a inscrição, você recebe um convite por e-mail e, ao aceitar, ganha {OFERTA.trialDias}{' '}
        dias grátis do plano Premium, sem cartão de crédito. Encerrado o período, é necessário escolher
        um plano pago para continuar usando o sistema; sem assinatura, o acesso é bloqueado e os dados
        ficam guardados.
      </p>
      <p>
        Você é responsável pela veracidade dos dados informados no cadastro e pela guarda da sua senha.
        Contas são pessoais e não devem ser compartilhadas.
      </p>

      <h2 className={H2}>3. Planos e preços</h2>
      <ul className="list-disc pl-6 space-y-1">
        {PLANOS.map((plano) => (
          <li key={plano.id}>
            <span className="text-white">{plano.nome}</span>: {formatarPreco(plano.preco)} por mês.
          </li>
        ))}
      </ul>
      <p>
        Os valores são cobrados por mês e podem ser reajustados mediante aviso prévio de 30 dias. Os
        limites de cada plano (processos, usuários, créditos de IA e automações) estão descritos na
        página de planos e podem ser consultados a qualquer momento dentro da plataforma.
      </p>

      <h2 className={H2}>4. Oferta de desconto do acesso antecipado</h2>
      <p>
        Quem envia o feedback completo durante os {OFERTA.trialDias} dias do teste recebe{' '}
        {OFERTA.descontoPercentual}% de desconto no plano Premium por {OFERTA.descontoMeses} meses: o
        Premium sai por {TEXTO_PREMIUM_COM_DESCONTO}. O desconto vale apenas no Premium, uma única vez
        por empresa, e precisa ser usado em até {OFERTA.prazoResgateDias} dias após o fim do teste.
        Start e Pro não têm desconto.
      </p>

      <h2 className={H2}>5. Cobrança recorrente</h2>
      <p>
        A assinatura é renovada automaticamente a cada mês, no mesmo meio de pagamento, por meio do
        Stripe. O processamento dos pagamentos é feito pelo Stripe; não armazenamos o número do cartão.
        A nota de cobrança fica disponível no portal de assinatura.
      </p>

      <h2 className={H2}>6. Cancelamento</h2>
      <p>
        Você pode cancelar a qualquer momento, sem multa, pelo botão de gerenciamento de assinatura em
        Minha Conta. O cancelamento vale até o fim do período já pago, mantendo o acesso até essa data.
      </p>

      <h2 className={H2}>7. Direito de arrependimento</h2>
      <p>
        Nas contratações feitas à distância, você tem o direito de arrependimento de 7 dias corridos,
        contados da contratação, nos termos do art. 49 do Código de Defesa do Consumidor, com reembolso
        integral do valor pago. Para exercer, basta solicitar pelo e-mail{' '}
        <span className="text-white">{CONTATO_PRIVACIDADE}</span> ou pelo formulário em{' '}
        <Link to="/lgpd" className={LINK}>
          /lgpd
        </Link>
        .
      </p>

      <h2 className={H2}>8. Responsabilidades do usuário</h2>
      <ul className="list-disc pl-6 space-y-1">
        <li>informar dados corretos e mantê-los atualizados;</li>
        <li>ter base legal e autorização para tratar os dados dos próprios clientes que cadastra;</li>
        <li>guardar sua senha e responder pelas ações realizadas na sua conta;</li>
        <li>usar o sistema apenas para finalidades lícitas.</li>
      </ul>

      <h2 className={H2}>9. Uso proibido</h2>
      <p>
        É vedado tentar acessar dados de outras empresas, contornar limites do plano, copiar ou
        redistribuir o sistema, inserir código malicioso, usar o serviço para fraude documental ou
        qualquer prática ilícita. O descumprimento pode levar à suspensão imediata da conta.
      </p>

      <h2 className={H2}>10. Limites de responsabilidade</h2>
      <p>
        O {EMPRESA.nome_fantasia} fornece uma ferramenta de gestão. A decisão sobre processos, valores e
        documentos enviados a órgãos públicos é do despachante. Não respondemos por informações
        inseridas pelo usuário, por indisponibilidades de serviços de terceiros (como Google, Stripe ou
        provedores de internet) nem por lucros cessantes, nos limites da legislação aplicável.
      </p>

      <h2 className={H2}>11. Disponibilidade do serviço</h2>
      <p>
        Trabalhamos para manter o sistema disponível, com manutenções programadas sempre que possível
        fora do horário comercial. Não há garantia de disponibilidade ininterrupta de 100%.
      </p>

      <h2 className={H2}>12. Propriedade intelectual</h2>
      <p>
        O código, a marca, o layout e os textos da plataforma pertencem a {EMPRESA.razao_social}. Os
        dados que você cadastra continuam seus. É concedida uma licença de uso limitada, não exclusiva e
        intransferível, enquanto a assinatura estiver ativa.
      </p>

      <h2 className={H2}>13. Suspensão e encerramento</h2>
      <p>
        Podemos suspender ou encerrar contas por inadimplência, uso proibido ou determinação legal,
        comunicando o motivo. Você pode encerrar sua conta a qualquer momento em Minha Conta, na seção
        Privacidade e dados.
      </p>

      <h2 className={H2}>14. Alteração dos termos</h2>
      <p>
        Estes termos podem ser atualizados. Mudanças relevantes serão comunicadas com antecedência
        mínima de 15 dias por e-mail ou aviso na plataforma. O uso após a vigência significa concordância
        com a nova versão.
      </p>

      <h2 className={H2}>15. Foro</h2>
      <p>
        Aplica-se a legislação brasileira. Fica eleito o foro da comarca de {EMPRESA.foro}, ressalvado o
        direito do consumidor de escolher o foro do seu domicílio.
      </p>

      <h2 className={H2}>16. Contato</h2>
      <p>
        Dúvidas sobre estes termos: <span className="text-white">{CONTATO_PRIVACIDADE}</span>.
      </p>

      <FornecedorRodape />
    </InfoPageLayout>
  );
}