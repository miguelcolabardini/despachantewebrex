import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import InfoPageLayout from '@/components/landing/InfoPageLayout';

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
        O trial dura 7 dias, com acesso a todos os recursos do plano Premium — gestão completa de processos,
        clientes, financeiro, documentos, WhatsApp e Portal do Cliente.
      </p>

      <h2 className={Q}>Como funciona o desconto pós-feedback?</h2>
      <p>
        Ao final do trial, você pode enviar um feedback sobre a sua experiência. Empresas que enviam feedback
        ganham 50% de desconto por 6 meses no plano Premium após o lançamento oficial. O benefício é válido uma
        vez por empresa.
      </p>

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