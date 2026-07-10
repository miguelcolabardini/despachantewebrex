import { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Send, Loader2 } from 'lucide-react';
import { toast } from 'sonner';

export default function PortalShortcut({ processo, cliente }) {
  const [loading, setLoading] = useState(false);

  async function enviar() {
    if (!cliente?.telefone) { toast.error('Cliente sem telefone cadastrado.'); return; }
    if (!cliente?.id) { toast.error('Cliente não identificado.'); return; }
    setLoading(true);
    try {
      let token = cliente?.portal_token;
      if (!token) {
        const res = await base44.functions.invoke('portalGerarToken', { cliente_id: cliente.id });
        if (res.data?.error) { toast.error(res.data.error); return; }
        token = res.data.portal_token;
      }
      const url = `${window.location.origin}/portal/consulta/${token}`;
      const nome = cliente?.nome || 'cliente';
      const msg = `Olá ${nome}.\n\nAcesse seu portal para acompanhar todos os seus processos em tempo real:\n\n${url}\n\nQualquer dúvida estou à disposição.`;
      const telefone = cliente.telefone.replace(/\D/g, '');
      window.open(`https://wa.me/${telefone}?text=${encodeURIComponent(msg)}`, '_blank');
      toast.success('Link gerado e aberto no WhatsApp!');
    } catch { toast.error('Erro ao gerar link do portal.'); }
    finally { setLoading(false); }
  }

  return (
    <Button
      size="sm"
      variant="outline"
      className="gap-1.5 h-8 text-xs bg-green-50 border-green-200 text-green-700 hover:bg-green-100 hover:text-green-800"
      onClick={enviar}
      disabled={loading}
      title="Enviar link do portal via WhatsApp"
    >
      {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
      Portal
    </Button>
  );
}