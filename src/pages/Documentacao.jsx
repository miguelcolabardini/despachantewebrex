import InfoPageLayout from '@/components/landing/InfoPageLayout';

const H2 = 'text-lg font-bold text-white pt-6';

export default function Documentacao() {
  return (
    <InfoPageLayout title="Documentação da" highlight="Plataforma">
      <p>Visão geral das funcionalidades disponíveis hoje no DespachanteWebrex.</p>

      <h2 className={H2}>Gestão de Processos</h2>
      <p>
        Cadastre processos por cliente e serviço, acompanhe o status (aguardando documentos, em andamento,
        aguardando taxas, finalizado ou cancelado), registre o histórico de cada mudança e controle prazos
        estimados.
      </p>

      <h2 className={H2}>Clientes e Veículos</h2>
      <p>
        Mantenha uma base de clientes e veículos organizada por empresa, com contatos, documentos e histórico de
        processos vinculados.
      </p>

      <h2 className={H2}>Financeiro e Orçamentos</h2>
      <p>
        Controle cobranças com vencimentos e status de pagamento, crie orçamentos com múltiplos serviços e gere o
        PDF pronto para enviar ao cliente.
      </p>

      <h2 className={H2}>Agendamentos</h2>
      <p>
        Calendário para prazos, reuniões, vistorias e entregas, com lembretes — agendamentos também podem ser
        criados pelos clientes pelo Portal.
      </p>

      <h2 className={H2}>Documentos</h2>
      <p>
        Controle de documentos por processo (solicitado, enviado, aprovado, rejeitado), com solicitação por link
        e envio pelo cliente pelo Portal do Cliente.
      </p>

      <h2 className={H2}>WhatsApp e mensagens</h2>
      <p>
        Modelos de mensagem com variáveis (nome do cliente, placa, status) e transmissão manual via links do
        WhatsApp — você dispara as mensagens pelo seu próprio WhatsApp, sem custo por mensagem.
      </p>

      <h2 className={H2}>Portal do Cliente</h2>
      <p>
        Cada cliente acompanha seus processos por um link seguro, confirmando o CPF: status em tempo real,
        documentos pendentes, cobranças, assinatura eletrônica de documentos e agendamentos.
      </p>

      <h2 className={H2}>Relatórios</h2>
      <p>
        Painéis com indicadores do seu escritório: processos ativos, receita, cobranças em atraso e desempenho
        mensal.
      </p>
    </InfoPageLayout>
  );
}