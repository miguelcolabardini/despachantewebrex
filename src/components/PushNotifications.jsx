import { useEffect, useRef, useCallback } from 'react';
import { base44 } from '@/api/base44Client';
import { toast } from 'sonner';
import { Bell, FileText, DollarSign, ClipboardCheck, AlertTriangle } from 'lucide-react';

const seenIds = new Set();

const ICONS = {
  bell: '🔔',
  doc: '📄',
  money: '💰',
  check: '✅',
  alert: '⚠️',
};

export default function PushNotifications() {
  const initialized = useRef(false);
  const permissionRef = useRef('default');

  // Solicita permissão para notificações nativas do navegador
  useEffect(() => {
    if (!('Notification' in window)) return;
    permissionRef.current = Notification.permission;
    if (Notification.permission === 'default') {
      Notification.requestPermission().then(p => { permissionRef.current = p; });
    }
  }, []);

  // Envia uma notificação nativa + toast interno
  const push = useCallback((title, body, iconKey = 'bell', tag) => {
    // Toast interno (sempre visível dentro do app)
    toast(title, {
      description: body,
      icon: <Bell className="w-4 h-4" />,
      duration: 6000,
    });

    // Notificação nativa do navegador (visível mesmo em segundo plano)
    if (permissionRef.current === 'granted' && document.hidden) {
      try {
        const n = new Notification(title, {
          body,
          icon: '/favicon.ico',
          badge: '/favicon.ico',
          tag,
          dir: 'ltr',
          lang: 'pt-BR',
        });
        // Foca a aba ao clicar
        n.onclick = () => {
          window.focus();
          n.close();
        };
        // Auto-fecha após 8s
        setTimeout(() => n.close(), 8000);
      } catch (e) {
        // Silencioso se não houver suporte
      }
    }
  }, []);

  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;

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

    // Notificações do histórico (mensagens enviadas, gatilhos)
    const unsubNotif = base44.entities.HistoricoNotificacao.subscribe((event) => {
      if (event.type !== 'create') return;
      const n = event.data;
      if (!n || seenIds.has(n.id)) return;
      seenIds.add(n.id);

      push(
        'Nova notificação',
        gatilhoLabels[n.gatilho] || n.mensagem_enviada?.slice(0, 80) || 'Você tem uma nova atualização',
        'bell',
        'notif_' + n.id
      );
    });

    // Documentos — novo documento enviado pelo cliente
    const unsubDoc = base44.entities.Documento.subscribe((event) => {
      if (event.type !== 'create') return;
      const d = event.data;
      if (!d || seenIds.has('doc_' + d.id)) return;
      seenIds.add('doc_' + d.id);

      push(
        'Documento recebido',
        d.nome ? `"${d.nome}" foi adicionado` : 'Novo documento disponível',
        'doc',
        'doc_' + d.id
      );
    });

    // Cobranças — nova cobrança criada
    const unsubCob = base44.entities.Cobranca.subscribe((event) => {
      if (event.type !== 'create') return;
      const c = event.data;
      if (!c || seenIds.has('cob_' + c.id)) return;
      seenIds.add('cob_' + c.id);

      const valor = c.valor ? `R$ ${c.valor.toFixed(2).replace('.', ',')}` : '';
      push(
        'Nova cobrança',
        valor ? `Cobrança de ${valor} criada` : 'Nova cobrança registrada',
        'money',
        'cob_' + c.id
      );
    });

    // Processos — mudança de status
    const unsubProc = base44.entities.Processo.subscribe((event) => {
      if (event.type !== 'update') return;
      const p = event.data;
      if (!p) return;
      const key = 'proc_status_' + p.id + '_' + p.status;
      if (seenIds.has(key)) return;
      seenIds.add(key);

      const statusLabels = {
        aguardando_docs: 'Aguardando documentos',
        em_andamento: 'Em andamento',
        aguardando_taxas: 'Aguardando taxas',
        finalizado: 'Finalizado',
        cancelado: 'Cancelado',
      };

      push(
        'Processo atualizado',
        p.numero ? `Processo ${p.numero}: ${statusLabels[p.status] || p.status}` : `Status: ${statusLabels[p.status] || p.status}`,
        'check',
        key
      );
    });

    // Assinaturas — documento assinado
    const unsubAssin = base44.entities.AssinaturaDocumento.subscribe((event) => {
      if (event.type !== 'update') return;
      const a = event.data;
      if (!a || a.status !== 'assinado') return;
      if (seenIds.has('assin_' + a.id)) return;
      seenIds.add('assin_' + a.id);

      push(
        'Documento assinado',
        a.nome_assinante ? `${a.nome_assinante} assinou o documento` : 'Um documento foi assinado',
        'check',
        'assin_' + a.id
      );
    });

    return () => {
      unsubNotif?.();
      unsubDoc?.();
      unsubCob?.();
      unsubProc?.();
      unsubAssin?.();
    };
  }, [push]);

  return null;
}