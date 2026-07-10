import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { useAuth } from '@/lib/AuthContext';
import { resolveEmpresaId } from '@/utils/tenantHelper';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Plus, Pencil, Trash2, MessageSquare, Copy, Check, Eye } from 'lucide-react';
import { toast } from 'sonner';
import { replaceVariables, STATUS_LABELS } from '@/utils/whatsappHelpers';
import { GATILHOS, getGatilhoLabel, getGatilhoIcon } from '@/utils/gatilhosWhatsApp';

const CATEGORIAS = [
  { value: 'cobranca', label: '💰 Cobrança', color: 'bg-orange-100 text-orange-700' },
  { value: 'status', label: '📋 Aviso de Status', color: 'bg-blue-100 text-blue-700' },
  { value: 'boas_vindas', label: '👋 Boas-vindas', color: 'bg-green-100 text-green-700' },
  { value: 'documentos', label: '📄 Documentos', color: 'bg-purple-100 text-purple-700' },
  { value: 'assinatura', label: '✍️ Assinatura', color: 'bg-pink-100 text-pink-700' },
  { value: 'lembrete', label: '⏰ Lembrete', color: 'bg-yellow-100 text-yellow-700' },
  { value: 'outro', label: '💬 Outro', color: 'bg-gray-100 text-gray-700' },
];

const VARIAVEIS = [
  { var: '{nome_cliente}', desc: 'Nome do cliente' },
  { var: '{telefone}', desc: 'Telefone do cliente' },
  { var: '{numero_processo}', desc: 'Número do processo' },
  { var: '{tipo_processo}', desc: 'Tipo de serviço' },
  { var: '{status}', desc: 'Status do processo' },
  { var: '{placa}', desc: 'Placa do veículo' },
  { var: '{veiculo}', desc: 'Marca, modelo e ano' },
  { var: '{despachante}', desc: 'Nome do despachante' },
  { var: '{data_atual}', desc: 'Data de hoje' },
  { var: '{valor_cobranca}', desc: 'Valor da cobrança (ex: R$ 150.00)' },
  { var: '{vencimento}', desc: 'Data de vencimento da cobrança' },
  { var: '{prazo}', desc: 'Prazo estimado do processo' },
];

const PREVIEW_DATA = {
  nome_cliente: 'João Silva',
  telefone: '(11) 99999-0000',
  numero_processo: 'PROC-2026-001',
  tipo_processo: 'Transferência de Veículo',
  status: 'Em Andamento',
  placa: 'ABC-1234',
  veiculo: 'Toyota Corolla 2024',
  despachante: 'DespachanteWebrex',
  data_atual: new Date().toLocaleDateString('pt-BR'),
  valor_cobranca: 'R$ 150.00',
  vencimento: '2026-07-15',
  prazo: '23/07/2026',
};

const MODELOS_PADRAO = [
  { nome: 'Boas-vindas', categoria: 'boas_vindas', gatilho: 'boas_vindas', status_gatilho: '', ativo: true, mensagem: 'Olá {nome_cliente}! 👋\n\nBem-vindo(a) ao nosso escritório de despachante! 🚗\n\nRegistramos seu processo de *{tipo_processo}* e já estamos trabalhando nisso.\n\nQualquer dúvida, pode falar com a gente aqui mesmo pelo WhatsApp! 😊' },
  { nome: 'Aguardando Documentos', categoria: 'documentos', gatilho: 'status_aguardando_docs', status_gatilho: 'aguardando_docs', ativo: true, mensagem: 'Olá {nome_cliente}! 📄\n\nSeu processo de *{tipo_processo}* (placa {placa}) está aguardando documentação.\n\nPor favor, entre em contato para verificar os documentos necessários. Assim que recebermos, daremos continuidade! 😊' },
  { nome: 'Processo em Andamento', categoria: 'status', gatilho: 'status_em_andamento', status_gatilho: 'em_andamento', ativo: true, mensagem: 'Olá {nome_cliente}! 📋\n\nSeu processo *{numero_processo}* de *{tipo_processo}* está em andamento.\n\nPlaca: {placa}\n\nAssim que houver novidades, entraremos em contato. 😊' },
  { nome: 'Cobrança Pendente', categoria: 'cobranca', gatilho: 'status_aguardando_taxas', status_gatilho: 'aguardando_taxas', ativo: true, mensagem: 'Olá {nome_cliente}! 💰\n\nPassando para informar que há uma cobrança pendente referente ao serviço de *{tipo_processo}* (placa {placa}).\n\nValor: *{valor_cobranca}*\nVencimento: *{vencimento}*\n\nQualquer dúvida, estamos à disposição! 😊' },
  { nome: 'Processo Finalizado', categoria: 'status', gatilho: 'status_finalizado', status_gatilho: 'finalizado', ativo: true, mensagem: 'Olá {nome_cliente}! 🎉\n\nSeu processo *{numero_processo}* de *{tipo_processo}* foi *finalizado* com sucesso!\n\nPlaca: {placa}\n\nFoi um prazer atendê-lo! ⭐' },
  { nome: 'Cobrança Criada', categoria: 'cobranca', gatilho: 'cobranca_criada', status_gatilho: '', ativo: true, mensagem: 'Olá {nome_cliente}! 💵\n\nGeramos uma nova cobrança para o processo *{numero_processo}* ({tipo_processo}).\n\nValor: *{valor_cobranca}*\nVencimento: *{vencimento}*\n\nEntre em contato para regularizar. 😊' },
  { nome: 'Documento Solicitado', categoria: 'documentos', gatilho: 'documento_solicitado', status_gatilho: '', ativo: true, mensagem: 'Olá {nome_cliente}! 📎\n\nSolicitamos um documento para o processo *{numero_processo}* de *{tipo_processo}* (placa {placa}).\n\nVocê pode enviá-lo pelo Portal do Cliente ou trazer pessoalmente. Obrigado! 😊' },
  { nome: 'Assinatura Solicitada', categoria: 'assinatura', gatilho: 'assinatura_solicitada', status_gatilho: '', ativo: true, mensagem: 'Olá {nome_cliente}! ✍️\n\nHá um documento aguardando sua assinatura digital no processo *{numero_processo}*.\n\nAcesse o Portal do Cliente para assinar. É rápido e seguro! 🔒' },
  { nome: 'Lembrete de Prazo', categoria: 'lembrete', gatilho: 'lembrete_prazo', status_gatilho: '', ativo: true, mensagem: 'Olá {nome_cliente}! ⏰\n\nLembramos que o prazo do seu processo *{numero_processo}* ({tipo_processo}, placa {placa}) está chegando: *{prazo}*.\n\nEstamos trabalhando para concluir tudo a tempo! 😊' },
];

const emptyForm = { nome: '', categoria: 'status', gatilho: '', status_gatilho: '', mensagem: '', ativo: true };

export default function ModelosMensagem() {
  const qc = useQueryClient();
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [editing, setEditing] = useState(null);
  const [copiedId, setCopiedId] = useState(null);
  const [filterCat, setFilterCat] = useState('todos');
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewMsg, setPreviewMsg] = useState('');

  const { data: modelos = [], isLoading } = useQuery({
    queryKey: ['modelos_mensagem'],
    queryFn: () => base44.entities.ModeloMensagem.list('-created_date', 200),
  });

  const saveMutation = useMutation({
    mutationFn: (data) => editing
      ? base44.entities.ModeloMensagem.update(editing.id, data)
      : base44.entities.ModeloMensagem.create({ ...data, empresa_id: resolveEmpresaId(user) }),
    onSuccess: () => {
      qc.invalidateQueries(['modelos_mensagem']);
      setOpen(false); setEditing(null); setForm(emptyForm);
      toast.success(editing ? 'Modelo atualizado!' : 'Modelo criado!');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.ModeloMensagem.delete(id),
    onSuccess: () => { qc.invalidateQueries(['modelos_mensagem']); toast.success('Modelo removido.'); },
  });

  async function importarPadrao() {
    await Promise.all(MODELOS_PADRAO.map(m => base44.entities.ModeloMensagem.create({ ...m, empresa_id: resolveEmpresaId(user) })));
    qc.invalidateQueries(['modelos_mensagem']);
    toast.success('Modelos padrão importados!');
  }

  function openEdit(m) {
    setEditing(m);
    setForm({
      nome: m.nome,
      categoria: m.categoria || 'status',
      gatilho: m.gatilho || '',
      status_gatilho: m.status_gatilho || '',
      mensagem: m.mensagem,
      ativo: m.ativo !== false,
    });
    setOpen(true);
  }

  function copiar(m) {
    navigator.clipboard.writeText(m.mensagem);
    setCopiedId(m.id);
    toast.success('Mensagem copiada!');
    setTimeout(() => setCopiedId(null), 2000);
  }

  function inserirVariavel(v) {
    setForm(f => ({ ...f, mensagem: f.mensagem + v }));
  }

  function preview(mensagem) {
    setPreviewMsg(replaceVariables(mensagem, PREVIEW_DATA));
    setPreviewOpen(true);
  }

  function handleSave() {
    const data = { ...form };
    if (data.gatilho && data.gatilho.startsWith('status_')) {
      data.status_gatilho = data.gatilho.replace('status_', '');
    } else {
      data.status_gatilho = '';
    }
    saveMutation.mutate(data);
  }

  const filtered = modelos.filter(m => filterCat === 'todos' || m.categoria === filterCat);

  return (
    <div className="bg-card rounded-xl border border-border shadow-sm">
      <div className="flex items-center justify-between px-5 py-4 border-b border-border flex-wrap gap-3">
        <div className="flex items-center gap-2">
          <MessageSquare className="w-4 h-4 text-primary" />
          <h2 className="text-sm font-semibold">Modelos de Mensagem WhatsApp</h2>
          <span className="text-xs text-muted-foreground">({modelos.length})</span>
        </div>
        <div className="flex gap-2">
          {modelos.length === 0 && (
            <Button size="sm" variant="outline" onClick={importarPadrao} className="h-8 text-xs gap-1.5">
              ✨ Importar modelos padrão
            </Button>
          )}
          <Button size="sm" onClick={() => { setEditing(null); setForm(emptyForm); setOpen(true); }} className="gap-2 h-8">
            <Plus className="w-3.5 h-3.5" /> Novo Modelo
          </Button>
        </div>
      </div>

      <div className="px-5 py-3 border-b border-border flex gap-2 flex-wrap">
        <button
          onClick={() => setFilterCat('todos')}
          className={`text-xs px-3 py-1 rounded-full transition-colors ${filterCat === 'todos' ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:bg-muted/80'}`}
        >
          Todos
        </button>
        {CATEGORIAS.map(c => (
          <button
            key={c.value}
            onClick={() => setFilterCat(c.value)}
            className={`text-xs px-3 py-1 rounded-full transition-colors ${filterCat === c.value ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:bg-muted/80'}`}
          >
            {c.label}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="p-5 space-y-3">{[...Array(3)].map((_, i) => <div key={i} className="h-20 bg-muted animate-pulse rounded-lg" />)}</div>
      ) : filtered.length === 0 ? (
        <div className="py-16 text-center text-muted-foreground">
          <MessageSquare className="w-10 h-10 mx-auto mb-3 opacity-30" />
          <p className="font-medium">Nenhum modelo cadastrado</p>
          <p className="text-xs mt-1">Crie modelos com variáveis dinâmicas para agilizar notificações</p>
          {modelos.length === 0 && (
            <Button variant="link" className="mt-2 text-primary text-xs" onClick={importarPadrao}>
              Importar modelos padrão
            </Button>
          )}
        </div>
      ) : (
        <div className="divide-y divide-border">
          {filtered.map(m => {
            const cat = CATEGORIAS.find(c => c.value === m.categoria);
            const gatilhoLabel = m.gatilho ? getGatilhoLabel(m.gatilho) : null;
            return (
              <div key={m.id} className="px-5 py-4 hover:bg-muted/30 transition-colors">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      <p className="text-sm font-semibold text-foreground">{m.nome}</p>
                      {m.ativo === false && <span className="text-xs bg-red-100 text-red-600 px-2 py-0.5 rounded-full font-medium">Inativo</span>}
                      {m.ativo !== false && <span className="text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded-full font-medium">Ativo</span>}
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${cat?.color}`}>{cat?.label}</span>
                      {gatilhoLabel && (
                        <span className="text-xs bg-orange-100 text-orange-700 px-2 py-0.5 rounded-full font-medium">
                          {getGatilhoIcon(m.gatilho)} {gatilhoLabel}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground whitespace-pre-line line-clamp-3">{m.mensagem}</p>
                  </div>
                  <div className="flex gap-1 flex-shrink-0">
                    <Button size="icon" variant="ghost" className="h-8 w-8" title="Pré-visualizar" onClick={() => preview(m.mensagem)}>
                      <Eye className="w-3.5 h-3.5" />
                    </Button>
                    <Button size="icon" variant="ghost" className="h-8 w-8" title="Copiar mensagem" onClick={() => copiar(m)}>
                      {copiedId === m.id ? <Check className="w-3.5 h-3.5 text-green-500" /> : <Copy className="w-3.5 h-3.5" />}
                    </Button>
                    <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => openEdit(m)}><Pencil className="w-3.5 h-3.5" /></Button>
                    <Button size="icon" variant="ghost" className="h-8 w-8 text-destructive hover:text-destructive" onClick={() => deleteMutation.mutate(m.id)}><Trash2 className="w-3.5 h-3.5" /></Button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? 'Editar Modelo' : 'Novo Modelo de Mensagem'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <Label>Nome do modelo *</Label>
              <Input value={form.nome} onChange={e => setForm({ ...form, nome: e.target.value })} placeholder="Ex: Status Atualizado" className="mt-1" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Categoria</Label>
                <Select value={form.categoria} onValueChange={v => setForm({ ...form, categoria: v })}>
                  <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {CATEGORIAS.map(c => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Gatilho Automático</Label>
                <Select value={form.gatilho} onValueChange={v => setForm({ ...form, gatilho: v })}>
                  <SelectTrigger className="mt-1"><SelectValue placeholder="Manual (sem gatilho)" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value={null}>Manual (sem gatilho)</SelectItem>
                    {GATILHOS.map(g => <SelectItem key={g.value} value={g.value}>{g.icon} {g.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium">Ativo</p>
                <p className="text-xs text-muted-foreground">Modelo disponível para uso no gatilho</p>
              </div>
              <Switch checked={form.ativo} onCheckedChange={v => setForm({ ...form, ativo: v })} />
            </div>
            <div>
              <Label>Mensagem *</Label>
              <Textarea
                value={form.mensagem}
                onChange={e => setForm({ ...form, mensagem: e.target.value })}
                placeholder="Digite sua mensagem... Use variáveis como {nome_cliente}"
                className="mt-1 h-40 resize-none text-sm"
              />
            </div>
            <div>
              <p className="text-xs font-medium text-muted-foreground mb-2">Inserir variável:</p>
              <div className="flex flex-wrap gap-1.5">
                {VARIAVEIS.map(v => (
                  <button
                    key={v.var}
                    onClick={() => inserirVariavel(v.var)}
                    title={v.desc}
                    className="text-xs bg-muted hover:bg-primary/10 hover:text-primary px-2 py-1 rounded-md transition-colors border border-border"
                  >
                    {v.var}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button onClick={handleSave} disabled={!form.nome || !form.mensagem || saveMutation.isPending}>
              {saveMutation.isPending ? 'Salvando...' : 'Salvar'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Eye className="w-4 h-4" /> Pré-visualização
            </DialogTitle>
          </DialogHeader>
          <div className="bg-[#e7f3e9] rounded-lg p-4">
            <p className="text-sm text-gray-800 whitespace-pre-line leading-relaxed">{previewMsg}</p>
          </div>
          <p className="text-xs text-muted-foreground">Esta é uma simulação com dados de exemplo. As variáveis serão substituídas pelos dados reais do processo.</p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPreviewOpen(false)}>Fechar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}