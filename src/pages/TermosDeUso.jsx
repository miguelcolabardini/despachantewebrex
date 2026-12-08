import InfoPageLayout from '@/components/landing/InfoPageLayout';
import { PLANOS, OFERTA, REGRAS_OFERTA, precoPlano } from '@/lib/planos-config';

const H2 = 'text-lg font-bold text-white pt-6';

export default function TermosDeUso() {
  return (
    <InfoPageLayout title="Termos de" highlight="Uso">
      <p className="text-slate-500 text-sm">Última atualização: 08/12/2026</p>

      <h2 className={H2}>1. Sobre o serviço</h2>
      <p>
        DespachanteWebrex é uma plataforma de gestão para despachantes — processos, clientes, veículos, documentos,
        financeiro e atendimento — operada pela Webexprex Technology, nome empresarial 70.329.305 GABRIEL MOIA
        TEIXEIRA, inscrita no CNPJ 70.329.305/0001-27, microempresa individual (MEI) com sede em Andradas/MG
        ("nós"). Ao criar uma conta ou utilizar a plataforma, você concorda com estes termos.
      </p>

      <h2 className={H2}>2. Acesso antecipado e período de teste</h2>
      <p>
        O acesso hoje acontece exclusivamente pelo acesso antecipado, mediante aprovação e convite. Cada empresa convidada recebe
        um teste gratuito de {OFERTA.trialDias} dias com os recursos do plano Premium, sem cartão de crédito. Durante o acesso antecipado, o serviço é
        oferecido sem garantias de disponibilidade contínua: podem ocorrer instabilidades, ajustes e alterações
        de funcionalidades sem aviso prévio.
      </p>
      <p>Regras da oferta de acesso antecipado:</p>
      <ul className="list-disc pl-5 space-y-1">
        {REGRAS_OFERTA.map((r) => <li key={r}>{r}</li>)}
      </ul>

      <h2 className={H2}>3. Condições de uso</h2>
      <p>
        Para usar a plataforma você concorda que vai: (i) fornecer informações verdadeiras no cadastro;
        (ii) usar o serviço de forma lícita; (iii) cadastrar na plataforma apenas dados de clientes com os quais
        você tenha relação de serviço e autorização para tratá-los. Os dados cadastrados por você são de sua
        responsabilidade.
      </p>

      <h2 className={H2}>4. Planos e preços</h2>
      <p>
        Após o teste gratuito, o uso da plataforma depende da assinatura de um dos planos mensais abaixo. Mudanças
        de preço serão comunicadas com antecedência.
      </p>
      <ul className="list-disc pl-5 space-y-1">
        {PLANOS.map((p) => (
          <li key={p.id}>{p.nome}: {precoPlano(p.id)}/mês.</li>
        ))}
      </ul>

      <h2 className={H2}>5. Integração com Google Drive</h2>
      <p>
        A integração com o Google Drive é opcional e funciona com a conta Google do próprio usuário, que autoriza o
        acesso. Os arquivos ficam no Drive dessa conta. O usuário é responsável por quem recebe os links de
        compartilhamento que ele mesmo cria e pode revogar esses links pela própria plataforma ou pela conta Google.
      </p>

      <h2 className={H2}>6. Documentos armazenados</h2>
      <p>
        O usuário é responsável pelo conteúdo dos documentos que envia ou armazena e por ter autorização dos
        titulares desses dados para tratá-los. É proibido enviar conteúdo ilícito, ofensivo ou que viole direitos de
        terceiros.
      </p>

      <h2 className={H2}>7. Pagamentos</h2>
      <p>
        Os pagamentos são processados pela Stripe. A Webexprex Technology não armazena dados de cartão de crédito.
      </p>

      <h2 className={H2}>8. Cancelamento, renovação e reembolso</h2>
      <p>
        A assinatura é mensal e se renova automaticamente. Você pode cancelar a qualquer momento, sem multa e sem
        fidelidade, com efeito ao fim do ciclo já pago.
      </p>
      <p>
        Direito de arrependimento: você pode pedir o reembolso integral em até 7 dias após a primeira contratação
        paga. Para cancelar ou pedir reembolso, escreva para{' '}
        <span className="text-white">webexprextechnology@gmail.com</span> ou use a página de Contato. Respondemos em
        até 2 dias úteis.
      </p>

      <h2 className={H2}>9. Lei aplicável e foro</h2>
      <p>
        Estes termos são regidos pelas leis do Brasil. Fica eleito o foro da Comarca de Andradas/MG, sem prejuízo do
        foro legal do consumidor quando aplicável.
      </p>

      <h2 className={H2}>10. Limitação de responsabilidade</h2>
      <p>
        O serviço é fornecido "no estado em que se encontra". Na medida permitida pela legislação aplicável, a
        Webexprex Technology não se responsabiliza por danos indiretos, lucros cessantes ou perdas resultantes de
        indisponibilidade, falhas ou erros do serviço. Nossa responsabilidade total é limitada ao valor efetivamente
        pago por você pelo serviço, quando houver.
      </p>

      <h2 className={H2}>11. Encerramento</h2>
      <p>
        Você pode encerrar o uso da plataforma a qualquer momento, simplesmente deixando de usá-la e nos comunicando.
        Podemos suspender contas que violem estes termos ou que abusem do serviço.
      </p>

      <h2 className={H2}>Contato</h2>
      <p>
        Dúvidas sobre estes termos podem ser enviadas para <span className="text-white">webexprextechnology@gmail.com</span>.
      </p>
    </InfoPageLayout>
  );
}