const ESTILOS = {
  teste: { rotulo: 'Em teste', classe: 'text-warning border-warning/40' },
  ativo: { rotulo: 'Ativo', classe: 'text-success border-success/40' },
  bloqueado: { rotulo: 'Bloqueado', classe: 'text-destructive border-destructive/40' },
  cancelado: { rotulo: 'Cancelado', classe: 'text-muted-foreground border-border' },
};

export default function StatusEmpresa({ status }) {
  const estilo = ESTILOS[status] || ESTILOS.cancelado;
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium ${estilo.classe}`}
    >
      {estilo.rotulo}
    </span>
  );
}