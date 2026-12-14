import LogoWebrex from './LogoWebrex';

/**
 * Marca oficial do DespachanteWebrex (mesma imagem do cabeçalho da landing).
 * Mantém a proporção original da imagem e funciona nos temas claro e escuro.
 */
export default function MarcaWebrex({ altura = 'h-9', className = '' }) {
  return (
    <div className={`rounded-xl overflow-hidden bg-black ring-1 ring-white/10 shrink-0 ${className}`}>
      <LogoWebrex className={`${altura} w-auto object-contain`} />
    </div>
  );
}