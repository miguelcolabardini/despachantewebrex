import InfoPageLayout from '@/components/landing/InfoPageLayout';
import { PLANOS, OFERTA, REGRAS_OFERTA, precoPlano } from '@/lib/planos-config';

const H2 = 'text-lg font-bold text-white pt-6';

export default function TermosDeUso() {
  return (
    <InfoPageLayout title="Termos de" highlight="Uso">
      <p className="text-slate-500 text-sm">Última atualização: 10/12/2026</p>

      <div className="mt-4 rounded-lg border border-amber-400/30 bg-amber-400/5 p-4">
        <p className="text-xs text-amber-200/90">
          <span className="font-semibold">Revisão jurídica pendente.</span> As cláusulas de cobrança, cancelamento,
          reembolso e reajuste foram redigidas para refletir a operação atual, mas o texto final precisa ser revisado
          por um advogado antes de ser considerado definitivo.
        </p>
      </div>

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
        A cobrança é mensal e recorrente, no valor do plano escolhido, feita automaticamente no mesmo dia de cada
        mês até que a assinatura seja cancelada. A nota fiscal é emitida com o CPF ou CNPJ informado no momento da
        compra.
      </p>

      <h2 className={H2}>8. Cancelamento, renovação e reembolso</h2>
      <p>
        A assinatura se renova automaticamente todo mês. Você pode cancelar a qualquer momento, sem multa e sem
        fidelidade, pelo botão "Gerenciar assinatura" em Minha Conta, dentro da própria plataforma. O cancelamento
        tem efeito ao fim do ciclo já pago: o acesso continua liberado até essa data e não há nova cobrança.
      </p>
      <p>
        Reembolso: se houver cobrança indevida, duplicada ou erro de processamento, devolvemos o valor integral. Fora
        dessas hipóteses, o mês já iniciado não é reembolsado, porque o serviço permanece disponível até o fim do
        ciclo.
      </p>
      <p>
        Direito de arrependimento (CDC, art. 49): nas compras feitas pela internet, você pode desistir em até 7 dias
        corridos após a contratação e receber o reembolso integral do valor pago. Para cancelar ou pedir reembolso,
        escreva para <span className="text-white">webexprextechnology@gmail.com</span> ou use a página de Contato.
        Respondemos em até 2 dias úteis.
      </p>

      <h2 className={H2}>9. Reajuste de preços</h2>
      <p>
        Qualquer reajuste de preço será comunicado com pelo menos 30 dias de antecedência, por e-mail e dentro da
        plataforma, e passa a valer apenas na renovação seguinte. Se você não concordar, pode cancelar antes da data
        do reajuste, sem custo.
      </p>

      <h2 className={H2}>10. Lei aplicável e foro</h2>
      <p>
        Estes termos são regidos pelas leis do Brasil. Fica eleito o foro da Comarca de Andradas/MG, sem prejuízo do
        foro legal do consumidor quando aplicável.
      </p>

      <h2 className={H2}>11. Limitação de responsabilidade</h2>
      <p>
        O serviço é fornecido "no estado em que se encontra". Na medida permitida pela legislação aplicável, a
        Webexprex Technology não se responsabiliza por danos indiretos, lucros cessantes ou perdas resultantes de
        indisponibilidade, falhas ou erros do serviço. Nossa responsabilidade total é limitada ao valor efetivamente
        pago por você pelo serviço, quando houver.
      </p>

      <h2 className={H2}>12. Encerramento</h2>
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