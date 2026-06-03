import { cn } from '@/lib/utils';

const STATUS_CONFIG = {
  aguardando_docs: { label: 'Aguardando Docs', color: 'bg-yellow-100 text-yellow-700 border-yellow-200' },
  em_andamento: { label: 'Em Andamento', color: 'bg-blue-100 text-blue-700 border-blue-200' },
  aguardando_taxas: { label: 'Aguardando Taxas', color: 'bg-orange-100 text-orange-700 border-orange-200' },
  finalizado: { label: 'Finalizado', color: 'bg-green-100 text-green-700 border-green-200' },
  cancelado: { label: 'Cancelado', color: 'bg-red-100 text-red-700 border-red-200' },
  pendente: { label: 'Pendente', color: 'bg-yellow-100 text-yellow-700 border-yellow-200' },
  pago: { label: 'Pago', color: 'bg-green-100 text-green-700 border-green-200' },
  vencido: { label: 'Vencido', color: 'bg-red-100 text-red-700 border-red-200' },
};

export default function StatusBadge({ status, className }) {
  const config = STATUS_CONFIG[status] || { label: status, color: 'bg-gray-100 text-gray-700 border-gray-200' };
  return (
    <span className={cn(
      'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border',
      config.color, className
    )}>
      {config.label}
    </span>
  );
}