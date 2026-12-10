export const LOGO_WEBEXPREX_URL =
  'https://media.base44.com/images/public/6a2037effb4227d62f342e6a/b4bdbc55a_unnamed1.jpg';

export default function LogoWebrex({ className = 'h-8 w-auto' }) {
  return <img src={LOGO_WEBEXPREX_URL} alt="Logotipo do DespachanteWebrex" className={className} />;
}