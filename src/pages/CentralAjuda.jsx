import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import InfoPageLayout from '@/components/landing/InfoPageLayout';
import { PLANOS, OFERTA, REGRAS_OFERTA, precoPlano } from '@/lib/planos-config';

const Q = 'text-lg font-bold text-white pt-6';

export default function CentralAjuda() {
  return (
    <InfoPageLayout title="Central de" highlight="Ajuda">
      <p>Perguntas frequentes sobre o acesso antecipado ao DespachanteWebrex.</p>

      <h2 className={Q}>Como funciona a inscrição no acesso antecipado?</h2>
      <p>
        Preencha o formulário de inscrição na página inicial. Nossa equipe analisa a inscrição e, se aprovada,
        enviamos um convite por e-mail com um link exclusivo para você criar sua conta e começar o teste.
      </p>

      <h2 className={Q}>Quanto dura o período de teste?</h2>
      <p>
        O teste gratuito dura {OFERTA.trialDias} dias, com todos os recursos do plano Premium e sem cartão de crédito.
      </p>

      <h2 className={Q}>Quais são os planos e valores?</h2>
      <ul className="list-disc pl-5 space-y-1">
        {PLANOS.map((p) => (
          <li key={p.id}>{p.nome}: {precoPlano(p.id)}/mês. {p.recursos.filter((r) => !r.startsWith('Tudo do')).join(', ')}.</li>
        ))}
      </ul>

      <h2 className={Q}>Como funciona o desconto pós-feedback?</h2>
      <ul className="list-disc pl-5 space-y-1">
        {REGRAS_OFERTA.map((r) => <li key={r}>{r}</li>)}
      </ul>

      <h2 className={Q}>Como meus clientes acompanham os processos?</h2>
      <p>
        Cada processo pode gerar um link do Portal do Cliente. O cliente acessa o link e confirma o CPF para ver
        status, documentos pendentes, cobranças e agendar atendimentos — sem precisar de conta.
      </p>

      <h2 className={Q}>Esqueci minha senha. E agora?</h2>
      <p>
        Na tela de login, clique em "Esqueci a senha" e informe seu e-mail para receber as instruções de
        redefinição.
      </p>

      <h2 className={Q}>Não encontrei minha dúvida</h2>
      <p>Fale com a gente pela página de Contato — respondemos o mais rápido possível.</p>
      <div className="pt-4">
        <Link to="/contato">
          <Button className="bg-red-600 hover:bg-red-700 text-white font-bold text-xs px-6 h-10 rounded-none tracking-widest uppercase">
            Ir para o Contato
          </Button>
        </Link>
      </div>
    </InfoPageLayout>
  );
}