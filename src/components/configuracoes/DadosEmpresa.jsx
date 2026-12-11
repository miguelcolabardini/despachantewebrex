import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Building2, Save } from 'lucide-react';
import { toast } from 'sonner';
import { resolveEmpresaId } from '@/utils/tenantHelper';

const emptyForm = {
  nome_empresa: '',
  razao_social: '',
  cnpj: '',
  endereco: '',
  telefone: '',
  email: '',
  whatsapp_numero: '',
  site_url: '',
  logo_url: '',
};

export default function DadosEmpresa() {
  const qc = useQueryClient();
  const [form, setForm] = useState(emptyForm);
  const [configId, setConfigId] = useState(null);

  const { data: configs = [] } = useQuery({
    queryKey: ['config_empresa'],
    queryFn: async () => {
      const me = await base44.auth.me();
      const eid = resolveEmpresaId(me);
      const all = await base44.entities.ConfiguracaoEmpresa.list();
      return (all || []).filter(c => !eid || c.empresa_id === eid);
    },
  });

  useEffect(() => {
    if (configs.length > 0) {
      const c = configs[0];
      setConfigId(c.id);
      setForm({
        nome_empresa: c.nome_empresa || '',
        razao_social: c.razao_social || '',
        cnpj: c.cnpj || '',
        endereco: c.endereco || '',
        telefone: c.telefone || '',
        email: c.email || '',
        whatsapp_numero: c.whatsapp_numero || '',
        site_url: c.site_url || '',
        logo_url: c.logo_url || '',
      });
    }
  }, [configs]);

  const saveMutation = useMutation({
    mutationFn: async (data) => {
      const me = await base44.auth.me();
      const empresaId = resolveEmpresaId(me);
      if (configId) {
        return base44.entities.ConfiguracaoEmpresa.update(configId, data);
      }
      return base44.entities.ConfiguracaoEmpresa.create({ ...data, empresa_id: empresaId });
    },
    onSuccess: () => {
      qc.invalidateQueries(['config_empresa']);
      toast.success('Dados da empresa salvos!');
    },
    onError: (err) => {
      toast.error('Erro ao salvar: ' + (err.message || 'tente novamente'));
    },
  });

  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  function handleSave() {
    saveMutation.mutate(form);
  }

  return (
    <div className="bg-card rounded-xl border border-border shadow-sm">
      <div className="flex items-center gap-2 px-5 py-4 border-b border-border">
        <Building2 className="w-4 h-4 text-primary" />
        <h2 className="text-sm font-semibold">Dados da Empresa</h2>
        <span className="text-xs text-muted-foreground">Exibidos no orçamento e no portal do cliente</span>
      </div>

      <div className="p-5 space-y-4">
        <div>
          <Label>Nome da Empresa / Despachante</Label>
          <Input
            value={form.nome_empresa}
            onChange={set('nome_empresa')}
            placeholder="Ex: GF Despachante"
            className="mt-1"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <Label>Razão social</Label>
            <Input value={form.razao_social} onChange={set('razao_social')} placeholder="GF Despachante Ltda" className="mt-1" />
          </div>
          <div>
            <Label>CNPJ</Label>
            <Input value={form.cnpj} onChange={set('cnpj')} placeholder="00.000.000/0001-00" className="mt-1" />
          </div>
        </div>

        <div>
          <Label>Endereço</Label>
          <Input
            value={form.endereco}
            onChange={set('endereco')}
            placeholder="Rua, número - Bairro, Cidade/UF"
            className="mt-1"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <Label>Telefone</Label>
            <Input
              value={form.telefone}
              onChange={set('telefone')}
              placeholder="(61) 3333-3333"
              className="mt-1"
            />
          </div>
          <div>
            <Label>E-mail</Label>
            <Input
              value={form.email}
              onChange={set('email')}
              placeholder="contato@suaempresa.com"
              className="mt-1"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <Label>WhatsApp (com DDI)</Label>
            <Input
              value={form.whatsapp_numero}
              onChange={set('whatsapp_numero')}
              placeholder="5511999999999"
              className="mt-1"
            />
          </div>
          <div>
            <Label>Site</Label>
            <Input
              value={form.site_url}
              onChange={set('site_url')}
              placeholder="www.suaempresa.com"
              className="mt-1"
            />
          </div>
        </div>

        <div>
          <Label>URL do Logo (opcional)</Label>
          <Input
            value={form.logo_url}
            onChange={set('logo_url')}
            placeholder="https://..."
            className="mt-1"
          />
        </div>

        <div className="flex justify-end pt-2">
          <Button onClick={handleSave} disabled={saveMutation.isPending} className="gap-2">
            <Save className="w-4 h-4" />
            {saveMutation.isPending ? 'Salvando...' : 'Salvar Dados'}
          </Button>
        </div>
      </div>
    </div>
  );
}