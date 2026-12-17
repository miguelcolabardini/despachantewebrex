import { Clock } from 'lucide-react';

// Auditoria da última alteração (gravada pelo backend). Uso interno apenas:
// nunca deve aparecer no portal do cliente nem em documentos enviados ao cliente.
export default function UltimaAlteracao({ registro, className = '' }) {
  if (!registro?.ultima_alteracao_em) return null;

  const data = new Date(registro.ultima_alteracao_em);
  if (Number.isNaN(data.getTime())) return null;

  const dia = data.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
  const hora = data.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

  return (
    <div className={`text-xs text-muted-foreground print:hidden ${className}`}>
      <p className="font-medium flex items-center gap-1.5">
        <Clock className="w-3 h-3" /> Última alteração
      </p>
      <p className="text-foreground mt-0.5">
        {registro.ultima_alteracao_por_nome || 'Não identificado'} em {dia} às {hora}
      </p>
    </div>
  );
}