import { MessageCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import { openWhatsApp, whatsappMessages } from '@/utils/whatsappHelpers';

export default function WhatsAppActions({ cliente, tipoServico, placa, valor }) {
  if (!cliente?.telefone) return null;

  const ctx = {
    nomeCliente: cliente.nome || 'Cliente',
    tipoServico: tipoServico || 'Serviço',
    placa: placa || '',
    valor: valor || 0,
  };

  const acoes = [
    {
      label: '📄 Cobrar documentos',
      fn: () => openWhatsApp(cliente.telefone, whatsappMessages.cobrarDocumentos(ctx)),
    },
    {
      label: '🔄 Informar andamento',
      fn: () => openWhatsApp(cliente.telefone, whatsappMessages.informarAndamento(ctx)),
    },
    {
      label: '✅ Serviço concluído',
      fn: () => openWhatsApp(cliente.telefone, whatsappMessages.servicoConcluido(ctx)),
    },
    null, // separador
    {
      label: '⚠️ Aviso de débito',
      fn: () => openWhatsApp(cliente.telefone, whatsappMessages.avisoDebito(ctx)),
    },
    {
      label: '📞 Solicitar retorno',
      fn: () => openWhatsApp(cliente.telefone, whatsappMessages.solicitarRetorno(ctx)),
    },
  ];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          size="icon"
          variant="ghost"
          className="h-8 w-8 text-green-600 hover:text-green-700 hover:bg-green-50"
          title="Enviar WhatsApp"
        >
          <MessageCircle className="w-4 h-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        {acoes.map((acao, i) =>
          acao === null ? (
            <DropdownMenuSeparator key={i} />
          ) : (
            <DropdownMenuItem key={i} onClick={acao.fn} className="cursor-pointer text-sm">
              {acao.label}
            </DropdownMenuItem>
          )
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}