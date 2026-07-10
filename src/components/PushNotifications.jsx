import { useEffect, useRef } from 'react';
import { base44 } from '@/api/base44Client';
import { toast } from 'sonner';
import { Bell, FileText, DollarSign, ClipboardCheck, AlertTriangle } from 'lucide-react';

const seenIds = new Set();

export default function PushNotifications() {
  const initialized = useRef(false);

  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;

    // Notificações do histórico (mensagens enviadas, gatilhos)
    const unsubNotif = base44.entities.HistoricoNotificacao.subscribe((event) => {
      if (event.type !== 'create') return;
      const n = event.data;
      if (!n || seenIds.has(n.id)) return;
      seenIds.add(n.id);

      const gatilhoLabels = {
        boas_vindas: 'Boas-vindas',
        status_em_andamento: 'Processo em andamento',
        status_aguardando_docs: 'Aguardando documentos',
        status_aguardando_taxas: 'Aguardando taxas',
        status_finalizado: 'Processo finalizado',
        cobranca_criada: 'Cobrança gerada',
        documento_solicitado: 'Documento solicitado',
        assinatura_solicitada: 'Assinatura solicitada',
        lembrete_prazo: 'Lembrete de prazo',
      };

      toast('Nova notificação', {
        description: gatilhoLabels[n.gatilho] || n.mensagem_enviada?.slice(0, 80) || 'Você tem uma nova atualização',
        icon: <Bell className="w-4 h-4" />,
        duration: 6000,
      });
    });

    // Documentos — novo documento enviado pelo cliente
    const unsubDoc = base44.entities.Documento.subscribe((event) => {
      if (event.type !== 'create') return;
      const d = event.data;
      if (!d || seenIds.has('doc_' + d.id)) return;
      seenIds.add('doc_' + d.id);

      toast('Documento recebido', {
        description: d.nome ? `"${d.nome}" foi adicionado` : 'Novo documento disponível',
        icon: <FileText className="w-4 h-4" />,
        duration: 5000,
      });
    });

    // Cobranças — nova cobrança criada
    const unsubCob = base44.entities.Cobranca.subscribe((event) => {
      if (event.type !== 'create') return;
      const c = event.data;
      if (!c || seenIds.has('cob_' + c.id)) return;
      seenIds.add('cob_' + c.id);

      const valor = c.valor ? `R$ ${c.valor.toFixed(2).replace('.', ',')}` : '';
      toast('Nova cobrança', {
        description: valor ? `Cobrança de ${valor} criada` : 'Nova cobrança registrada',
        icon: <DollarSign className="w-4 h-4" />,
        duration: 5000,
      });
    });

    // Processos — mudança de status
    const unsubProc = base44.entities.Processo.subscribe((event) => {
      if (event.type !== 'update') return;
      const p = event.data;
      if (!p) return;
      const key = 'proc_status_' + p.id;
      if (seenIds.has(key)) return;
      seenIds.add(key);

      const statusLabels = {
        aguardando_docs: 'Aguardando documentos',
        em_andamento: 'Em andamento',
        aguardando_taxas: 'Aguardando taxas',
        finalizado: 'Finalizado',
        cancelado: 'Cancelado',
      };

      toast('Processo atualizado', {
        description: p.numero ? `Processo ${p.numero}: ${statusLabels[p.status] || p.status}` : `Status: ${statusLabels[p.status] || p.status}`,
        icon: <ClipboardCheck className="w-4 h-4" />,
        duration: 5000,
      });
    });

    // Assinaturas — documento assinado
    const unsubAssin = base44.entities.AssinaturaDocumento.subscribe((event) => {
      if (event.type !== 'update') return;
      const a = event.data;
      if (!a || a.status !== 'assinado') return;
      if (seenIds.has('assin_' + a.id)) return;
      seenIds.add('assin_' + a.id);

      toast.success('Documento assinado', {
        description: a.nome_assinante ? `${a.nome_assinante} assinou o documento` : 'Um documento foi assinado',
        icon: <ClipboardCheck className="w-4 h-4" />,
        duration: 6000,
      });
    });

    return () => {
      unsubNotif?.();
      unsubDoc?.();
      unsubCob?.();
      unsubProc?.();
      unsubAssin?.();
    };
  }, []);

  return null;
}