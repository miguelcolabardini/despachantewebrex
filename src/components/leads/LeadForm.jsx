import { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

const ORIGENS = [
  { value: 'whatsapp', label: 'WhatsApp' },
  { value: 'site', label: 'Site' },
  { value: 'indicacao', label: 'Indicação' },
  { value: 'google', label: 'Google' },
  { value: 'instagram', label: 'Instagram' },
  { value: 'facebook', label: 'Facebook' },
  { value: 'outro', label: 'Outro' },
];

export default function LeadForm({ open, onOpenChange, lead, onSave }) {
  const [form, setForm] = useState({
    nome: lead?.nome || '',
    telefone: lead?.telefone || '',
    email: lead?.email || '',
    origem: lead?.origem || 'whatsapp',
    servico_interesse: lead?.servico_interesse || '',
    observacoes: lead?.observacoes || '',
    valor_orcamento: lead?.valor_orcamento || '',
    data_proximo_contato: lead?.data_proximo_contato || '',
    veiculo_placa: lead?.veiculo_placa || '',
    veiculo_modelo: lead?.veiculo_modelo || '',
    veiculo_marca: lead?.veiculo_marca || '',
    veiculo_ano: lead?.veiculo_ano || '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit() {
    if (!form.nome.trim()) return;
    setLoading(true);
    setError('');
    try {
      if (lead?.id) {
        await base44.entities.Lead.update(lead.id, form);
      } else {
        await base44.entities.Lead.create(form);
      }
      onSave?.();
      onOpenChange(false);
    } catch (e) {
      setError(e.message || 'Erro ao salvar');
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{lead?.id ? 'Editar Lead' : 'Novo Lead'}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 pt-2">
          <div className="space-y-2">
            <Label>Nome *</Label>
            <Input value={form.nome} onChange={e => setForm(p => ({ ...p, nome: e.target.value }))} placeholder="Nome do lead" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label>Telefone</Label>
              <Input value={form.telefone} onChange={e => setForm(p => ({ ...p, telefone: e.target.value }))} placeholder="(11) 99999-9999" />
            </div>
            <div className="space-y-2">
              <Label>Email</Label>
              <Input value={form.email} onChange={e => setForm(p => ({ ...p, email: e.target.value }))} placeholder="email@exemplo.com" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label>Origem</Label>
              <Select value={form.origem} onValueChange={v => setForm(p => ({ ...p, origem: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {ORIGENS.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Serviço interesse</Label>
              <Input value={form.servico_interesse} onChange={e => setForm(p => ({ ...p, servico_interesse: e.target.value }))} placeholder="Transferência, etc." />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label>Valor Orçamento</Label>
              <Input value={form.valor_orcamento} onChange={e => setForm(p => ({ ...p, valor_orcamento: e.target.value }))} type="number" placeholder="0.00" />
            </div>
            <div className="space-y-2">
              <Label>Próximo contato</Label>
              <Input value={form.data_proximo_contato} onChange={e => setForm(p => ({ ...p, data_proximo_contato: e.target.value }))} type="date" />
            </div>
          </div>
          <div className="space-y-2">
            <Label>Veículo (placa)</Label>
            <Input value={form.veiculo_placa} onChange={e => setForm(p => ({ ...p, veiculo_placa: e.target.value }))} placeholder="ABC-1234" />
          </div>
          <div className="space-y-2">
            <Label>Observações</Label>
            <Textarea value={form.observacoes} onChange={e => setForm(p => ({ ...p, observacoes: e.target.value }))} rows={2} />
          </div>
          {error && <p className="text-sm text-red-500">{error}</p>}
          <Button onClick={handleSubmit} disabled={loading || !form.nome.trim()} className="w-full">
            {loading ? 'Salvando...' : lead?.id ? 'Salvar alterações' : 'Criar Lead'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}