import InfoPageLayout from '@/components/landing/InfoPageLayout';
import { PLANOS, OFERTA, REGRAS_OFERTA, precoPlano } from '@/lib/planos-config';

const H2 = 'text-lg font-bold text-white pt-6';

export default function TermosDeUso() {
  return (
    <InfoPageLayout title="Termos de" highlight="Uso">
      <p className="text-slate-500 text-sm">Documento em vigor durante a fase de acesso antecipado da plataforma.</p>

      <h2 className={H2}>1. Sobre o serviço</h2>
      <p>
        DespachanteWebrex é uma plataforma de gestão para despachantes — processos, clientes, veículos, documentos,
        financeiro e atendimento — operada pela WebEsprex ("nós"). Ao criar uma conta ou utilizar a plataforma,
        você concorda com estes termos.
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

      <h2 className={H2}>5. Limitação de responsabilidade</h2>
      <p>
        O serviço é fornecido "no estado em que se encontra". Na medida permitida pela legislação aplicável, a
        WebEsprex não se responsabiliza por danos indiretos, lucros cessantes ou perdas resultantes de
        indisponibilidade, falhas ou erros do serviço. Nossa responsabilidade total é limitada ao valor efetivamente
        pago por você pelo serviço, quando houver.
      </p>

      <h2 className={H2}>6. Encerramento</h2>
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