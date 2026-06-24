import { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import LeadForm from '@/components/leads/LeadForm';
import ConverterLeadModal from '@/components/leads/ConverterLeadModal';
import { openWhatsApp } from '@/utils/whatsappHelpers';
import { gerarMensagemFollowup } from '@/utils/aiHelpers';
import {
  Plus, MessageCircle, TrendingUp, Target, DollarSign, CheckCircle, XCircle,
  Phone, Mail, Calendar, Car, ChevronDown, Users, ArrowRight, Sparkles
} from 'lucide-react';
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd';
import { format, parseISO, startOfMonth, endOfMonth } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { toast } from 'sonner';

const COLUNAS = [
  { id: 'novo', label: 'Novo Lead', color: 'border-blue-400 bg-blue-50', dot: 'bg-blue-500' },
  { id: 'contato_realizado', label: 'Contato Realizado', color: 'border-cyan-400 bg-cyan-50', dot: 'bg-cyan-500' },
  { id: 'orcamento_enviado', label: 'Orçamento Enviado', color: 'border-yellow-400 bg-yellow-50', dot: 'bg-yellow-500' },
  { id: 'negociacao', label: 'Negociação', color: 'border-orange-400 bg-orange-50', dot: 'bg-orange-500' },
  { id: 'fechado', label: 'Fechado', color: 'border-green-400 bg-green-50', dot: 'bg-green-500' },
  { id: 'perdido', label: 'Perdido', color: 'border-red-400 bg-red-50', dot: 'bg-red-500' },
];

const ORIGEM_LABELS = {
  whatsapp: 'WhatsApp', site: 'Site', indicacao: 'Indicação',
  google: 'Google', instagram: 'Instagram', facebook: 'Facebook', outro: 'Outro',
};

export default function Leads() {
  const queryClient = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [editingLead, setEditingLead] = useState(null);
  const [convertingLead, setConvertingLead] = useState(null);
  const [detailLead, setDetailLead] = useState(null);
  const [aiMessage, setAiMessage] = useState('');
  const [generatingAI, setGeneratingAI] = useState(false);

  const { data: leads = [] } = useQuery({
    queryKey: ['leads'],
    queryFn: () => base44.entities.Lead.list('-created_date', 500),
  });

  const { data: responsaveis = [] } = useQuery({
    queryKey: ['users'],
    queryFn: () => base44.entities.User.list(),
  });

  const updateLeadStatus = useMutation({
    mutationFn: ({ id, status }) => base44.entities.Lead.update(id, { status }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['leads'] }),
  });

  async function handleGerarFollowup(lead) {
    setGeneratingAI(true);
    setAiMessage('');
    try {
      const msg = await gerarMensagemFollowup(lead);
      setAiMessage(msg);
      toast.success('Mensagem sugerida pela IA!');
    } catch {
      toast.error('Erro ao gerar sugestão.');
    } finally {
      setGeneratingAI(false);
    }
  }

  function onDragEnd(result) {
    if (!result.destination) return;
    const { draggableId, destination } = result;
    if (destination.droppableId !== result.source.droppableId) {
      updateLeadStatus.mutate({ id: draggableId, status: destination.droppableId });
    }
  }

  const leadsPorColuna = useMemo(() => {
    const map = {};
    COLUNAS.forEach(c => { map[c.id] = []; });
    leads.forEach(l => {
      const col = map[l.status];
      if (col) col.push(l);
      else map.novo?.push(l);
    });
    return map;
  }, [leads]);

  // Dashboard stats
  const hoje = new Date();
  const inicioMes = format(startOfMonth(hoje), 'yyyy-MM-dd');
  const fimMes = format(endOfMonth(hoje), 'yyyy-MM-dd');

  const leadsMes = leads.filter(l => l.created_date >= inicioMes && l.created_date <= fimMes).length;
  const fechados = leadsPorColuna.fechado?.length || 0;
  const perdidos = leadsPorColuna.perdido?.length || 0;
  const totalAtivos = leads.length - (leadsPorColuna.perdido?.length || 0);
  const taxaConversao = totalAtivos > 0 ? Math.round((fechados / totalAtivos) * 100) : 0;
  const valorNegociacao = leadsPorColuna.negociacao?.reduce((acc, l) => acc + (l.valor_orcamento || 0), 0) || 0;

  // Lembretes (próximo contato)
  const lembretes = leads
    .filter(l => l.data_proximo_contato && !['fechado', 'perdido'].includes(l.status))
    .sort((a, b) => (a.data_proximo_contato || '').localeCompare(b.data_proximo_contato || ''))
    .slice(0, 5);

  function getResponsavelNome(id) {
    if (!id) return '—';
    const u = responsaveis.find(r => r.id === id);
    return u?.full_name || '—';
  }

  return (
    <div className="p-6 max-w-full mx-auto">
      {/* ── HEADER ── */}
      <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Funil Comercial</h1>
          <p className="text-sm text-muted-foreground mt-0.5">{leads.length} leads • {fechados} convertidos</p>
        </div>
        <Button onClick={() => { setEditingLead(null); setShowForm(true); }} className="gap-2">
          <Plus className="w-4 h-4" /> Novo Lead
        </Button>
      </div>

      {/* ── KPIs ── */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 mb-6">
        <KpiItem icon={Users} label="Leads do mês" value={leadsMes} color="blue" />
        <KpiItem icon={TrendingUp} label="Taxa conversão" value={`${taxaConversao}%`} color="green" />
        <KpiItem icon={CheckCircle} label="Fechados" value={fechados} color="green" />
        <KpiItem icon={DollarSign} label="Em negociação" value={`R$ ${valorNegociacao.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`} color="orange" />
        <KpiItem icon={XCircle} label="Perdidos" value={perdidos} color="red" />
      </div>

      {/* ── LEMBRETES ── */}
      {lembretes.length > 0 && (
        <div className="bg-card rounded-xl border border-border shadow-sm p-4 mb-6">
          <div className="flex items-center gap-2 mb-3">
            <Calendar className="w-4 h-4 text-primary" />
            <h2 className="text-sm font-semibold">Lembretes de Follow-up</h2>
          </div>
          <div className="flex flex-wrap gap-2">
            {lembretes.map(l => (
              <button
                key={l.id}
                onClick={() => setDetailLead(l)}
                className="flex items-center gap-2 text-xs bg-muted/60 rounded-lg px-3 py-2 hover:bg-muted transition-colors"
              >
                <Calendar className="w-3 h-3 text-primary" />
                <span className="font-medium">{l.nome}</span>
                <span className="text-muted-foreground">{l.data_proximo_contato ? format(parseISO(l.data_proximo_contato), 'dd/MM') : '—'}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ── KANBAN ── */}
      <DragDropContext onDragEnd={onDragEnd}>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 min-h-[60vh]">
          {COLUNAS.map(coluna => (
            <div key={coluna.id} className="flex flex-col">
              {/* Cabeçalho da coluna */}
              <div className="flex items-center gap-2 mb-3 px-2">
                <div className={`w-2.5 h-2.5 rounded-full ${coluna.dot}`} />
                <h3 className="text-xs font-semibold text-foreground uppercase tracking-wide">{coluna.label}</h3>
                <span className="ml-auto text-xs text-muted-foreground bg-muted px-1.5 py-0.5 rounded-full">
                  {leadsPorColuna[coluna.id]?.length || 0}
                </span>
              </div>

              <Droppable droppableId={coluna.id}>
                {(provided, snapshot) => (
                  <div
                    ref={provided.innerRef}
                    {...provided.droppableProps}
                    className={`flex-1 rounded-lg border-2 border-dashed p-2 space-y-2 transition-colors min-h-[120px]
                      ${snapshot.isDraggingOver ? `${coluna.color} border-solid` : 'border-muted bg-muted/20'}`}
                  >
                    {(leadsPorColuna[coluna.id] || []).map((lead, index) => (
                      <Draggable key={lead.id} draggableId={lead.id} index={index}>
                        {(provided, snapshot) => (
                          <div
                            ref={provided.innerRef}
                            {...provided.draggableProps}
                            {...provided.dragHandleProps}
                            className={`bg-card border border-border rounded-lg p-3 shadow-sm hover:shadow-md transition-all cursor-grab active:cursor-grabbing
                              ${snapshot.isDragging ? 'shadow-lg ring-2 ring-primary scale-105' : ''}`}
                            onClick={() => setDetailLead(lead)}
                          >
                            <p className="text-sm font-semibold text-foreground truncate">{lead.nome}</p>
                            <div className="flex items-center gap-2 mt-1.5 text-xs text-muted-foreground">
                              {lead.telefone && (
                                <span className="flex items-center gap-1">
                                  <Phone className="w-3 h-3" /> {lead.telefone}
                                </span>
                              )}
                            </div>
                            {lead.servico_interesse && (
                              <p className="text-xs text-muted-foreground mt-1 truncate">{lead.servico_interesse}</p>
                            )}
                            <div className="flex items-center gap-1 mt-2 text-[10px] text-muted-foreground/70">
                              <span className="bg-muted px-1.5 py-0.5 rounded">{ORIGEM_LABELS[lead.origem] || lead.origem}</span>
                              {lead.valor_orcamento > 0 && (
                                <span className="bg-muted px-1.5 py-0.5 rounded">
                                  R$ {Number(lead.valor_orcamento).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                                </span>
                              )}
                            </div>
                            {lead.data_proximo_contato && (
                              <p className="text-[10px] text-primary mt-1 flex items-center gap-1">
                                <Calendar className="w-3 h-3" />
                                {format(parseISO(lead.data_proximo_contato), 'dd/MM/yyyy')}
                              </p>
                            )}
                          </div>
                        )}
                      </Draggable>
                    ))}
                    {provided.placeholder}
                    {(!leadsPorColuna[coluna.id] || leadsPorColuna[coluna.id].length === 0) && !snapshot.isDraggingOver && (
                      <p className="text-xs text-muted-foreground/50 text-center py-8">Arraste leads aqui</p>
                    )}
                  </div>
                )}
              </Droppable>
            </div>
          ))}
        </div>
      </DragDropContext>

      {/* ── MODAIS ── */}
      <LeadForm
        open={showForm}
        onOpenChange={setShowForm}
        lead={editingLead}
        onSave={() => queryClient.invalidateQueries({ queryKey: ['leads'] })}
      />

      {convertingLead && (
        <ConverterLeadModal
          open={!!convertingLead}
          onOpenChange={(v) => { if (!v) setConvertingLead(null); }}
          lead={convertingLead}
        />
      )}

      {/* ── DETALHE DO LEAD ── */}
      <Dialog open={!!detailLead} onOpenChange={(v) => { if (!v) setDetailLead(null); }}>
        <DialogContent className="max-w-md max-h-[85vh] overflow-y-auto">
          {detailLead && (
            <>
              <DialogHeader>
                <DialogTitle>{detailLead.nome}</DialogTitle>
              </DialogHeader>
              <div className="space-y-3 pt-2">
                <div className="flex items-center gap-4 flex-wrap">
                  {detailLead.telefone && (
                    <span className="text-sm flex items-center gap-1"><Phone className="w-3.5 h-3.5 text-muted-foreground" /> {detailLead.telefone}</span>
                  )}
                  {detailLead.email && (
                    <span className="text-sm flex items-center gap-1"><Mail className="w-3.5 h-3.5 text-muted-foreground" /> {detailLead.email}</span>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div><span className="text-muted-foreground">Origem:</span> {ORIGEM_LABELS[detailLead.origem] || detailLead.origem}</div>
                  <div><span className="text-muted-foreground">Status:</span> {COLUNAS.find(c => c.id === detailLead.status)?.label || detailLead.status}</div>
                  {detailLead.servico_interesse && <div><span className="text-muted-foreground">Serviço:</span> {detailLead.servico_interesse}</div>}
                  {detailLead.valor_orcamento > 0 && <div><span className="text-muted-foreground">Orçamento:</span> R$ {Number(detailLead.valor_orcamento).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</div>}
                  {detailLead.data_proximo_contato && <div><span className="text-muted-foreground">Próx. contato:</span> {format(parseISO(detailLead.data_proximo_contato), 'dd/MM/yyyy')}</div>}
                </div>

                {detailLead.veiculo_placa && (
                  <div className="flex items-center gap-2 text-sm bg-muted/40 p-2 rounded">
                    <Car className="w-4 h-4 text-muted-foreground" />
                    <span>{detailLead.veiculo_placa} {detailLead.veiculo_marca && `• ${detailLead.veiculo_marca}`} {detailLead.veiculo_modelo && detailLead.veiculo_modelo}</span>
                  </div>
                )}

                {detailLead.observacoes && (
                  <div>
                    <p className="text-xs text-muted-foreground mb-1">Observações:</p>
                    <p className="text-sm text-foreground/80 whitespace-pre-wrap">{detailLead.observacoes}</p>
                  </div>
                )}

                {detailLead.convertido_em_cliente && (
                  <Link to={`/app/clientes`} className="flex items-center gap-2 text-sm text-green-600 bg-green-50 p-2 rounded">
                    <CheckCircle className="w-4 h-4" /> Convertido em cliente
                  </Link>
                )}

                {/* Sugestão IA */}
                {aiMessage && (
                  <div className="p-3 bg-purple-50 border border-purple-200 rounded-lg">
                    <div className="flex items-center gap-1.5 mb-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-purple-600" />
                      <span className="text-xs font-semibold text-purple-700">Sugestão da IA</span>
                    </div>
                    <p className="text-sm text-purple-900 whitespace-pre-line">{aiMessage}</p>
                    {detailLead.telefone && (
                      <Button
                        size="sm" variant="outline" className="gap-1 mt-2 text-green-600 border-green-200"
                        onClick={() => openWhatsApp(detailLead.telefone, aiMessage)}
                      >
                        <MessageCircle className="w-3.5 h-3.5" /> Enviar via WhatsApp
                      </Button>
                    )}
                  </div>
                )}

                <div className="flex gap-2 pt-2 border-t border-border">
                  {detailLead.telefone && (
                    <Button
                      size="sm" variant="outline" className="gap-1"
                      onClick={(e) => { e.stopPropagation(); openWhatsApp(detailLead.telefone, `Olá ${detailLead.nome}!`); }}
                    >
                      <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
                    </Button>
                  )}
                  <Button
                    size="sm" variant="ghost" className="gap-1 text-purple-600"
                    onClick={() => handleGerarFollowup(detailLead)}
                    disabled={generatingAI}
                  >
                    {generatingAI ? (
                      <div className="w-3.5 h-3.5 border-2 border-purple-300 border-t-purple-600 rounded-full animate-spin" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5" />
                    )}
                    Sugerir Follow-up
                  </Button>
                  <Button size="sm" variant="outline" className="gap-1"
                    onClick={() => { setDetailLead(null); setEditingLead(detailLead); setShowForm(true); }}>
                    Editar
                  </Button>
                  {detailLead.status !== 'fechado' && detailLead.status !== 'perdido' && (
                    <Button size="sm" variant="default" className="gap-1 ml-auto"
                      onClick={() => { setDetailLead(null); setConvertingLead(detailLead); }}>
                      <CheckCircle className="w-3.5 h-3.5" /> Converter
                    </Button>
                  )}
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function KpiItem({ icon: Icon, label, value, color }) {
  const colors = { blue: 'text-blue-600', green: 'text-green-600', orange: 'text-orange-600', red: 'text-red-600' };
  return (
    <div className="bg-card rounded-xl border border-border shadow-sm p-4">
      <div className="flex items-center gap-2 mb-1">
        <Icon className={`w-4 h-4 ${colors[color]}`} />
        <p className="text-xs text-muted-foreground">{label}</p>
      </div>
      <p className="text-xl font-bold text-foreground">{value}</p>
    </div>
  );
}