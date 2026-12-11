import { EMPRESA, IDENTIFICACAO_FORNECEDOR } from '@/lib/empresa-legal';

// Identificação do fornecedor exigida pelo Decreto 7.962/2013, no rodapé das páginas legais.
export default function FornecedorRodape() {
  return (
    <footer className="mt-12 border-t border-white/10 pt-6 text-xs leading-relaxed text-slate-500">
      <p className="font-medium text-slate-400">{EMPRESA.nome_fantasia}</p>
      <p>{IDENTIFICACAO_FORNECEDOR}</p>
      <p>
        <a href={EMPRESA.site} className="underline underline-offset-2 hover:text-white">
          {EMPRESA.site}
        </a>
      </p>
      <p>
        WhatsApp:{' '}
        <a
          href={EMPRESA.whatsapp_link}
          target="_blank"
          rel="noopener noreferrer"
          className="underline underline-offset-2 hover:text-white"
        >
          {EMPRESA.whatsapp_exibicao}
        </a>
      </p>
    </footer>
  );
}