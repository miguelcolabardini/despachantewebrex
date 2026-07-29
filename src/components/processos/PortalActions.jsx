import { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Copy, ExternalLink, MessageCircle, Link2, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { formatPhone } from '@/utils/whatsappHelpers';

export default function PortalActions({ processo, cliente }) {
  const [token, setToken] = useState(cliente?.portal_token || '');
  const [gerando, setGerando] = useState(false);

  const link = token ? `${window.location.origin}/portal/consulta/${token}` : '';

  async function garantirToken() {
    if (token) return token;
    if (!cliente?.id) {
      toast.error('Cliente não identificado.');
      return null;
    }
    setGerando(true);
    try {
      const res = await base44.functions.invoke('portalGerarToken', { cliente_id: cliente.id });
      if (res.data?.error) { toast.error(res.data.error); return null; }
      setToken(res.data.portal_token);
      return res.data.portal_token;
    } catch { toast.error('Erro ao gerar link do portal.'); return null; }
    finally { setGerando(false); }
  }

  async function copiarLink() {
    const t = await garantirToken();
    if (!t) return;
    const url = `${window.location.origin}/portal/consulta/${t}`;
    try {
      await navigator.clipboard.writeText(url);
      toast.success('Link copiado!');
    } catch {
      const input = document.createElement('input');
      input.value = url;
      document.body.appendChild(input);
      input.select();
      document.execCommand('copy');
      document.body.removeChild(input);
      toast.success('Link copiado!');
    }
  }

  async function abrirPortal() {
    const t = await garantirToken();
    if (!t) return;
    window.open(`${window.location.origin}/portal/consulta/${t}`, '_blank');
  }

  async function enviarWhatsApp() {
    const t = await garantirToken();
    if (!t) return;
    const url = `${window.location.origin}/portal/consulta/${t}`;
    const nome = cliente?.nome || 'cliente';
    const msg = `Olá ${nome}.\n\nAcesse seu portal para acompanhar todos os seus processos em tempo real:\n\n${url}\n\nQualquer dúvida estou à disposição.`;
    const telefone = formatPhone(cliente?.telefone || '');
    const waUrl = `https://wa.me/${telefone}?text=${encodeURIComponent(msg)}`;
    window.open(waUrl, '_blank');
  }

  if (!token && !gerando) {
    return (
      <Button size="sm" variant="outline" className="gap-1.5 h-8" onClick={garantirToken}>
        <Link2 className="w-3.5 h-3.5" /> Gerar Link do Portal
      </Button>
    );
  }

  return (
    <div className="flex items-center gap-2 flex-wrap">
      <Button size="sm" variant="outline" className="gap-1.5 h-8" onClick={copiarLink} disabled={gerando}>
        {gerando ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Copy className="w-3.5 h-3.5" />}
        Copiar Link
      </Button>
      <Button size="sm" variant="outline" className="gap-1.5 h-8" onClick={abrirPortal} disabled={gerando}>
        <ExternalLink className="w-3.5 h-3.5" /> Abrir Portal
      </Button>
      <Button size="sm" className="gap-1.5 h-8 bg-green-600 hover:bg-green-500 text-white" onClick={enviarWhatsApp} disabled={gerando || !cliente?.telefone}>
        <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
      </Button>
    </div>
  );
}