import { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Card } from '@/components/ui/card';
import PageHeader from '@/components/shared/PageHeader';
import AutomacaoToggle from '@/components/automacoes/AutomacaoToggle';
import AssistenteDialog from '@/components/automacoes/AssistenteDialog';
import { resolveEmpresaId } from '@/utils/tenantHelper';
import { Bell, MessageSquare, FileText, Loader2, ChevronRight } from 'lucide-react';

const ACOES_ASSISTENTE = [
  {
    tipo: 'mensagem',
    titulo: 'Gerar mensagem',
    ajuda: 'Escreve uma mensagem pronta para enviar ao cliente sobre o processo.',
    icone: MessageSquare,
  },
  {
    tipo: 'followup',
    titulo: 'Follow-up de cobrança',
    ajuda: 'Escreve um lembrete cordial para o cliente com cobrança em aberto.',
    icone: Bell,
  },
  {
    tipo: 'resumo',
    titulo: 'Resumo do processo',
    ajuda: 'Resume o histórico e a situação atual do processo.',
    icone: FileText,
  },
];

export default function CentralAutomacoes() {
  const [configId, setConfigId] = useState(null);
  const [flags, setFlags] = useState({ cobrancas: true, status: true });
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState('');
  const [erroSalvar, setErroSalvar] = useState('');
  const [usos, setUsos] = useState({ qtd: 0, limite: 0, ilimitado: false });
  const [assistente, setAssistente] = useState(null);

  useEffect(() => {
    (async () => {
      try {
        const me = await base44.auth.me();
        const empresaId = resolveEmpresaId(me);
        const [configs, registrosUso, planos] = await Promise.all([
          base44.entities.ConfiguracaoEmpresa.list().catch(() => []),
          base44.entities.UsoIA.filter({ empresa_id: me.id }).catch(() => []),
          base44.entities.PlanoEmpresa.filter({ empresa_id: empresaId }).catch(() => []),
        ]);

        const config = (configs || []).find(c => !empresaId || c.empresa_id === empresaId);
        if (config) {
          setConfigId(config.id);
          setFlags({
            cobrancas: config.automacao_cobrancas_ativa !== false,
            status: config.automacao_status_cliente_ativa !== false,
          });
        }

        const inicioMes = new Date();
        inicioMes.setDate(1);
        inicioMes.setHours(0, 0, 0, 0);
        const qtd = (registrosUso || []).filter(u => (u.data || u.created_date || '') >= inicioMes.toISOString()).length;
        const plano = (planos || [])[0];
        setUsos({
          qtd,
          limite: plano?.creditos_ia_limite ?? 0,
          ilimitado: plano?.plano === 'premium',
        });
      } catch {
        /* mantém os padrões */
      } finally {
        setCarregando(false);
      }
    })();
  }, []);

  async function alternar(chave, valor) {
    const campo = chave === 'cobrancas' ? 'automacao_cobrancas_ativa' : 'automacao_status_cliente_ativa';
    const anterior = flags[chave];
    setFlags(f => ({ ...f, [chave]: valor }));
    setSalvando(chave);
    setErroSalvar('');
    try {
      if (configId) {
        await base44.entities.ConfiguracaoEmpresa.update(configId, { [campo]: valor });
      } else {
        const me = await base44.auth.me();
        const criada = await base44.entities.ConfiguracaoEmpresa.create({
          empresa_id: resolveEmpresaId(me),
          automacao_cobrancas_ativa: chave === 'cobrancas' ? valor : true,
          automacao_status_cliente_ativa: chave === 'status' ? valor : true,
        });
        setConfigId(criada.id);
      }
    } catch {
      setFlags(f => ({ ...f, [chave]: anterior }));
      setErroSalvar('Não foi possível salvar agora. Tente novamente.');
    } finally {
      setSalvando('');
    }
  }

  const textoUsos = usos.ilimitado || usos.limite <= 0
    ? `Usos do assistente neste mês: ${usos.qtd}`
    : `Usos do assistente neste mês: ${usos.qtd} de ${usos.limite}`;

  return (
    <div className="p-4 sm:p-6 max-w-3xl mx-auto w-full min-w-0 space-y-6">
      <PageHeader
        title="Automações"
        subtitle="Escolha o que o sistema faz sozinho pela sua operação"
      />

      <Card className="p-5">
        <h2 className="text-sm font-semibold text-foreground mb-1">Avisos automáticos</h2>
        <p className="text-xs text-muted-foreground mb-2">
          Você pode desligar e religar quando quiser.
        </p>

        {carregando ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <div className="divide-y divide-border">
            <AutomacaoToggle
              titulo="Lembrete de cobranças vencidas"
              descricao="Resumo diário por e-mail com as cobranças em aberto."
              ativo={flags.cobrancas}
              onToggle={v => alternar('cobrancas', v)}
              salvando={salvando === 'cobrancas'}
            />
            <AutomacaoToggle
              titulo="Aviso de andamento ao cliente"
              descricao="Portal, e-mail e link de WhatsApp quando o status mudar."
              ativo={flags.status}
              onToggle={v => alternar('status', v)}
              salvando={salvando === 'status'}
            />
          </div>
        )}

        {erroSalvar && <p className="text-xs text-destructive mt-3">{erroSalvar}</p>}
      </Card>

      <Card className="p-5">
        <h2 className="text-sm font-semibold text-foreground mb-1">Assistente</h2>
        <p className="text-xs text-muted-foreground mb-4">
          Textos prontos escritos a partir dos dados do processo que você escolher.
        </p>

        <div className="space-y-2">
          {ACOES_ASSISTENTE.map(({ tipo, titulo, ajuda, icone: Icone }) => (
            <button
              key={tipo}
              type="button"
              onClick={() => setAssistente(tipo)}
              className="w-full flex items-center gap-3 p-3 min-h-12 rounded-lg border border-border hover:border-primary/40 hover:bg-muted/30 transition-colors text-left"
            >
              <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                <Icone className="w-4 h-4 text-primary" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-foreground">{titulo}</p>
                <p className="text-xs text-muted-foreground leading-relaxed">{ajuda}</p>
              </div>
              <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0" />
            </button>
          ))}
        </div>

        <p className="text-xs text-muted-foreground mt-4">{textoUsos}</p>
      </Card>

      <AssistenteDialog
        tipo={assistente}
        aberto={!!assistente}
        onOpenChange={v => { if (!v) setAssistente(null); }}
        onConcluido={() => setUsos(u => ({ ...u, qtd: u.qtd + 1 }))}
      />
    </div>
  );
}