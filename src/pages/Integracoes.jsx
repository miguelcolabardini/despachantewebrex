import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import PageHeader from '@/components/shared/PageHeader';
import { useAuth } from '@/lib/AuthContext';
import { resolveEmpresaId } from '@/utils/tenantHelper';
import {
  FileText, Table2, Database, CheckCircle2, XCircle,
  Settings, RefreshCw, Activity, AlertCircle, Sparkles, Clock,
  Link2, Loader2
} from 'lucide-react';

const INTEGRATIONS = [
  {
    type: 'googledocs',
    connectorId: '6a50584949fac90971104242',
    name: 'Google Docs',
    description: 'Geração automática de contratos, procurações, declarações e recibos a partir de modelos.',
    icon: FileText,
    color: 'text-blue-400',
    bgColor: 'bg-blue-500/10',
    borderColor: 'border-blue-500/20',
    configFields: [
      { key: 'pasta_modelos_id', label: 'ID da Pasta de Modelos', placeholder: 'Ex: 1a2b3c4d5e6f...' },
    ],
  },
  {
    type: 'googlesheets',
    connectorId: '6a50586267bc24f563e9eed9',
    name: 'Google Sheets',
    description: 'Sincronização automática de relatórios financeiros com planilhas Google.',
    icon: Table2,
    color: 'text-emerald-400',
    bgColor: 'bg-emerald-500/10',
    borderColor: 'border-emerald-500/20',
    configFields: [
      { key: 'planilha_id', label: 'ID da Planilha', placeholder: 'Ex: 1a2b3c4d5e6f...' },
      { key: 'aba_nome', label: 'Nome da Aba', placeholder: 'Ex: Financeiro' },
    ],
  },
  {
    type: 'airtable',
    connectorId: '6a505873f7bbf8915953f4f1',
    name: 'Airtable',
    description: 'Sincronização de dados com bases Airtable — importar, exportar e sincronizar.',
    icon: Database,
    color: 'text-orange-400',
    bgColor: 'bg-orange-500/10',
    borderColor: 'border-orange-500/20',
    configFields: [
      { key: 'base_id', label: 'Base ID', placeholder: 'Ex: appXXXXXXXXXXXX' },
      { key: 'table_id', label: 'Table ID', placeholder: 'Ex: tblXXXXXXXXXXXX' },
    ],
  },
];

export default function Integracoes() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [configDialog, setConfigDialog] = useState(null);
  const [configValues, setConfigValues] = useState({});
  const [saving, setSaving] = useState(false);
  const [connectedStatus, setConnectedStatus] = useState({});
  const [connecting, setConnecting] = useState(null);

  const fetchStatus = async () => {
    setLoading(true);
    try {
      const res = await base44.functions.invoke('verificarIntegracoes', {});
      setData(res.data);
    } catch (e) {
      console.error(e);
    }
    setLoading(false);
  };

  const fetchConnectionStatus = async () => {
    try {
      const res = await base44.functions.invoke('verificarConectores', {});
      setConnectedStatus(res.data?.status || {});
    } catch (e) {
      console.error(e);
    }
  };

  const handleConnect = async (connectorId) => {
    setConnecting(connectorId);
    try {
      const url = await base44.connectors.connectAppUser(connectorId);
      const popup = window.open(url, '_blank');
      const timer = setInterval(() => {
        if (!popup || popup.closed) {
          clearInterval(timer);
          fetchConnectionStatus();
          setConnecting(null);
        }
      }, 500);
    } catch (e) {
      console.error(e);
      setConnecting(null);
    }
  };

  const handleDisconnect = async (connectorId) => {
    try {
      await base44.connectors.disconnectAppUser(connectorId);
      fetchConnectionStatus();
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    fetchStatus();
    fetchConnectionStatus();
  }, []);

  const openConfig = (integration) => {
    const existing = data?.configs?.[integration.type];
    let parsed = {};
    try { parsed = existing?.config ? JSON.parse(existing.config) : {}; } catch (_) {}
    setConfigValues(parsed);
    setConfigDialog({ ...integration, configId: existing?.id, frequencia: existing?.frequencia_sincronizacao || 'manual' });
  };

  const saveConfig = async () => {
    setSaving(true);
    try {
      const existing = data?.configs?.[configDialog.type];
      const payload = {
        empresa_id: resolveEmpresaId(user),
        integration_type: configDialog.type,
        ativo: true,
        config: JSON.stringify(configValues),
        frequencia_sincronizacao: configDialog.frequencia,
      };
      if (existing?.id) {
        await base44.entities.IntegracaoConfig.update(existing.id, payload);
      } else {
        await base44.entities.IntegracaoConfig.create(payload);
      }
      setConfigDialog(null);
      fetchStatus();
    } catch (e) {
      console.error(e);
    }
    setSaving(false);
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return '—';
    return new Date(dateStr).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="w-8 h-8 border-4 border-primary/20 border-t-primary rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Integrações e Automações"
        subtitle="Conecte ferramentas externas e automatize tarefas operacionais"
      >
        <Button variant="outline" size="sm" onClick={fetchStatus}>
          <RefreshCw className="w-4 h-4 mr-2" /> Atualizar
        </Button>
      </PageHeader>

      {/* Dashboard de Status */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-emerald-500/10 flex items-center justify-center">
              <CheckCircle2 className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <p className="text-2xl font-bold">{Object.values(connectedStatus).filter(s => s?.conectado).length}/3</p>
              <p className="text-xs text-muted-foreground">Integrações ativas</p>
            </div>
          </div>
        </Card>
        <Card className="p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-blue-500/10 flex items-center justify-center">
              <Activity className="w-5 h-5 text-blue-400" />
            </div>
            <div>
              <p className="text-2xl font-bold">{data?.metricas?.totalOperacoes || 0}</p>
              <p className="text-xs text-muted-foreground">Operações totais</p>
            </div>
          </div>
        </Card>
        <Card className="p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-red-500/10 flex items-center justify-center">
              <AlertCircle className="w-5 h-5 text-red-400" />
            </div>
            <div>
              <p className="text-2xl font-bold">{data?.metricas?.totalErrosRecentes || 0}</p>
              <p className="text-xs text-muted-foreground">Erros recentes</p>
            </div>
          </div>
        </Card>
        <Card className="p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-purple-500/10 flex items-center justify-center">
              <Sparkles className="w-5 h-5 text-purple-400" />
            </div>
            <div>
              <p className="text-2xl font-bold">IA</p>
              <p className="text-xs text-muted-foreground">Arquitetura pronta</p>
            </div>
          </div>
        </Card>
      </div>

      {/* Cards de Integração */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {INTEGRATIONS.map((integ) => {
          const isConnected = connectedStatus[integ.type]?.conectado;
          const config = data?.configs?.[integ.type];
          const Icon = integ.icon;
          return (
            <Card key={integ.type} className={`p-5 border ${isConnected ? integ.borderColor : 'border-border'}`}>
              <div className="flex items-start gap-4">
                <div className={`w-12 h-12 rounded-xl ${integ.bgColor} flex items-center justify-center flex-shrink-0`}>
                  <Icon className={`w-6 h-6 ${integ.color}`} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <h3 className="font-semibold text-base">{integ.name}</h3>
                    {isConnected ? (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">
                        <CheckCircle2 className="w-3 h-3" /> Conectado
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground bg-muted px-2 py-0.5 rounded-full">
                        <XCircle className="w-3 h-3" /> Desconectado
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-muted-foreground mb-3">{integ.description}</p>

                  {config?.ultima_sincronizacao && (
                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground mb-3">
                      <Clock className="w-3 h-3" />
                      Última sincronização: {formatDate(config.ultima_sincronizacao)}
                    </div>
                  )}

                  <div className="flex gap-2 flex-wrap">
                    {isConnected ? (
                      <>
                        <Button size="sm" variant="outline" onClick={() => openConfig(integ)}>
                          <Settings className="w-3.5 h-3.5 mr-1.5" /> Configurar
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleDisconnect(integ.connectorId)}
                          className="text-destructive hover:text-destructive"
                        >
                          <XCircle className="w-3.5 h-3.5 mr-1.5" /> Desconectar
                        </Button>
                      </>
                    ) : (
                      <Button
                        size="sm"
                        onClick={() => handleConnect(integ.connectorId)}
                        disabled={connecting === integ.connectorId}
                      >
                        {connecting === integ.connectorId ? (
                          <><Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" /> Conectando...</>
                        ) : (
                          <><Link2 className="w-3.5 h-3.5 mr-1.5" /> Conectar Conta</>
                        )}
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Logs Recentes */}
      <Card className="p-5">
        <h3 className="font-semibold mb-4 flex items-center gap-2">
          <Activity className="w-4 h-4" /> Logs de Sincronização
        </h3>
        {data?.logsRecentes?.length > 0 ? (
          <div className="space-y-2">
            {data.logsRecentes.map((log) => (
              <div key={log.id} className="flex items-center gap-3 py-2 border-b border-border last:border-0">
                <div className={`w-2 h-2 rounded-full ${
                  log.status === 'sucesso' ? 'bg-emerald-500' :
                  log.status === 'erro' ? 'bg-red-500' : 'bg-yellow-500'
                }`} />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{log.acao}</p>
                  <p className="text-xs text-muted-foreground">{log.detalhes || log.integration_type}</p>
                </div>
                <span className="text-xs text-muted-foreground flex-shrink-0">{formatDate(log.data_evento)}</span>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground text-center py-6">Nenhuma operação registrada ainda.</p>
        )}
      </Card>

      {/* Config Dialog */}
      {configDialog && (
        <Dialog open onOpenChange={() => setConfigDialog(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Configurar {configDialog.name}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-2">
              {configDialog.configFields.map((field) => (
                <div key={field.key} className="space-y-1.5">
                  <Label>{field.label}</Label>
                  <Input
                    value={configValues[field.key] || ''}
                    onChange={(e) => setConfigValues({ ...configValues, [field.key]: e.target.value })}
                    placeholder={field.placeholder}
                  />
                </div>
              ))}
              <div className="space-y-1.5">
                <Label>Frequência de Sincronização</Label>
                <div className="p-3 rounded-lg bg-amber-500/5 border border-amber-500/20">
                  <p className="text-xs text-amber-600 flex items-center gap-1.5">
                    <AlertCircle className="w-3.5 h-3.5" />
                    Modo manual apenas — a sincronização acontece quando você solicitar.
                  </p>
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setConfigDialog(null)}>Cancelar</Button>
              <Button onClick={saveConfig} disabled={saving}>
                {saving ? 'Salvando...' : 'Salvar Configuração'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}