import { base44 } from '@/api/base44Client';
import { toast } from 'sonner';

// Referência privada = qualquer valor que não seja uma URL pública (http/https)
export function ehArquivoPrivado(valor) {
  return !!valor && !/^https?:\/\//i.test(String(valor));
}

// Abre o arquivo do documento: URL pública abre direto; referência privada pede
// uma URL assinada de curta duração ao servidor (valida empresa ou token do portal).
export async function abrirArquivoSeguro(documento, extra = {}) {
  const valor = documento?.file_url;
  if (!valor) return;
  if (!ehArquivoPrivado(valor)) {
    window.open(valor, '_blank', 'noopener');
    return;
  }
  try {
    const res = await base44.functions.invoke('documentoLinkSeguro', {
      documento_id: documento.id,
      ...extra,
    });
    const url = res.data?.url;
    if (!url) throw new Error();
    window.open(url, '_blank', 'noopener');
  } catch {
    toast.error('Não foi possível abrir o arquivo. Tente novamente.');
  }
}