export const GATILHOS = [
  { value: 'boas_vindas', label: 'Boas-vindas (Novo Processo)', desc: 'Dispara quando um novo processo é criado', icon: '👋' },
  { value: 'status_aguardando_docs', label: 'Status: Aguardando Documentos', desc: 'Dispara quando o status muda para Aguardando Documentos', icon: '📄' },
  { value: 'status_em_andamento', label: 'Status: Em Andamento', desc: 'Dispara quando o status muda para Em Andamento', icon: '🔄' },
  { value: 'status_aguardando_taxas', label: 'Status: Aguardando Taxas', desc: 'Dispara quando o status muda para Aguardando Taxas', icon: '💰' },
  { value: 'status_finalizado', label: 'Status: Finalizado', desc: 'Dispara quando o processo é finalizado', icon: '✅' },
  { value: 'status_cancelado', label: 'Status: Cancelado', desc: 'Dispara quando o processo é cancelado', icon: '❌' },
  { value: 'cobranca_criada', label: 'Cobrança Criada', desc: 'Dispara quando uma nova cobrança é gerada', icon: '💵' },
  { value: 'documento_solicitado', label: 'Documento Solicitado', desc: 'Dispara quando um documento é solicitado ao cliente', icon: '📎' },
  { value: 'assinatura_solicitada', label: 'Assinatura Solicitada', desc: 'Dispara quando uma assinatura é solicitada', icon: '✍️' },
  { value: 'lembrete_prazo', label: 'Lembrete de Prazo', desc: 'Dispara 3 dias antes do prazo estimado (verificação diária automática)', icon: '⏰' },
];

export function getGatilhoLabel(value) {
  return GATILHOS.find(g => g.value === value)?.label || value;
}

export function getGatilhoIcon(value) {
  return GATILHOS.find(g => g.value === value)?.icon || '💬';
}