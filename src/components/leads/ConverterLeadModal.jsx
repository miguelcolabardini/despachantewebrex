import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export default function ConverterLeadModal({ open, onOpenChange, lead, onSuccess }) {
  const [form, setForm] = useState({
    nome: lead?.nome || '',
    telefone: lead?.telefone || '',
    email: lead?.email || '',
    endereco: '',
    observacoes: lead?.observacoes || '',
    // Veículo opcional
    criarVeiculo: false,
    placa: lead?.veiculo_placa || '',
    modelo: lead?.veiculo_modelo || '',
    marca: lead?.veiculo_marca || '',
    ano: lead?.veiculo_ano || '',
  });

  const queryClient = useQueryClient();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleConverter() {
    setLoading(true);
    setError('');
    try {
      // 1. Criar Cliente
      const cliente = await base44.entities.Cliente.create({
        nome: form.nome,
        telefone: form.telefone,
        email: form.email,
        endereco: form.endereco,
        observacoes: form.observacoes,
      });

      // 2. Criar Veículo se solicitado
      if (form.criarVeiculo && form.placa) {
        await base44.entities.Veiculo.create({
          cliente_id: cliente.id,
          placa: form.placa,
          modelo: form.modelo,
          marca: form.marca,
          ano: form.ano ? Number(form.ano) : undefined,
        });
      }

      // 3. Atualizar Lead
      await base44.entities.Lead.update(lead.id, {
        status: 'fechado',
        convertido_em_cliente: cliente.id,
        historico: [
          ...(lead.historico || []),
          {
            data: new Date().toISOString(),
            status_anterior: lead.status,
            status_novo: 'fechado',
            observacao: 'Lead convertido em cliente',
          },
        ],
      });

      queryClient.invalidateQueries({ queryKey: ['leads'] });
      queryClient.invalidateQueries({ queryKey: ['clientes'] });
      onSuccess?.(cliente);
      onOpenChange(false);
    } catch (e) {
      setError(e.message || 'Erro ao converter lead');
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Converter Lead em Cliente</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 pt-2">
          <div className="space-y-2">
            <Label>Nome</Label>
            <Input value={form.nome} onChange={e => setForm(p => ({ ...p, nome: e.target.value }))} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label>Telefone</Label>
              <Input value={form.telefone} onChange={e => setForm(p => ({ ...p, telefone: e.target.value }))} />
            </div>
            <div className="space-y-2">
              <Label>Email</Label>
              <Input value={form.email} onChange={e => setForm(p => ({ ...p, email: e.target.value }))} />
            </div>
          </div>
          <div className="space-y-2">
            <Label>Endereço</Label>
            <Input value={form.endereco} onChange={e => setForm(p => ({ ...p, endereco: e.target.value }))} />
          </div>
          <div className="space-y-2">
            <Label>Observações</Label>
            <Textarea value={form.observacoes} onChange={e => setForm(p => ({ ...p, observacoes: e.target.value }))} rows={2} />
          </div>

          <div className="flex items-center gap-2 pt-2 border-t border-border">
            <input
              type="checkbox"
              id="criarVeiculo"
              checked={form.criarVeiculo}
              onChange={e => setForm(p => ({ ...p, criarVeiculo: e.target.checked }))}
              className="rounded"
            />
            <Label htmlFor="criarVeiculo" className="cursor-pointer">Criar veículo para este cliente</Label>
          </div>

          {form.criarVeiculo && (
            <div className="space-y-3 pl-1 border-l-2 border-primary/30 pl-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label>Placa</Label>
                  <Input value={form.placa} onChange={e => setForm(p => ({ ...p, placa: e.target.value }))} />
                </div>
                <div className="space-y-2">
                  <Label>Ano</Label>
                  <Input value={form.ano} onChange={e => setForm(p => ({ ...p, ano: e.target.value }))} type="number" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label>Marca</Label>
                  <Input value={form.marca} onChange={e => setForm(p => ({ ...p, marca: e.target.value }))} />
                </div>
                <div className="space-y-2">
                  <Label>Modelo</Label>
                  <Input value={form.modelo} onChange={e => setForm(p => ({ ...p, modelo: e.target.value }))} />
                </div>
              </div>
            </div>
          )}

          {error && <p className="text-sm text-red-500">{error}</p>}

          <Button onClick={handleConverter} disabled={loading || !form.nome} className="w-full gap-2">
            {loading ? 'Convertendo...' : '✅ Converter em Cliente'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}