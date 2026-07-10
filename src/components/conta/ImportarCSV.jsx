import { useState, useRef } from 'react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Upload, Loader2, FileUp, Lock, CheckCircle2 } from 'lucide-react';
import { toast } from 'sonner';

const ENTIDADES = [
  { value: 'Cliente', label: 'Clientes', requiredFields: ['nome'] },
  { value: 'Veiculo', label: 'Veículos', requiredFields: ['cliente_id', 'placa', 'modelo'] },
  { value: 'Lead', label: 'Leads', requiredFields: ['nome'] },
  { value: 'Cobranca', label: 'Cobranças', requiredFields: ['processo_id', 'cliente_id', 'valor'] },
];

export default function ImportarCSV({ isPremium }) {
  const [entidade, setEntidade] = useState('Cliente');
  const [importando, setImportando] = useState(false);
  const [resultado, setResultado] = useState(null);
  const fileRef = useRef(null);

  if (!isPremium) {
    return (
      <div className="bg-card rounded-xl border border-border shadow-sm p-5">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-lg bg-muted flex items-center justify-center flex-shrink-0">
            <Lock className="w-5 h-5 text-muted-foreground" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-foreground">Importar Dados (CSV)</h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              A importação de dados via CSV está disponível apenas no plano <strong>Premium</strong>.
              Faça upgrade para importar clientes, veículos, leads e cobranças em massa.
            </p>
          </div>
        </div>
      </div>
    );
  }

  function parseCSV(text) {
    const lines = text.trim().split(/\r?\n/);
    if (lines.length < 2) return [];
    const headers = lines[0].split(',').map(h => h.trim().replace(/^"|"$/g, ''));
    const rows = [];
    for (let i = 1; i < lines.length; i++) {
      const values = lines[i].split(',').map(v => v.trim().replace(/^"|"$/g, ''));
      if (values.length !== headers.length) continue;
      const obj = {};
      headers.forEach((h, idx) => {
        const val = values[idx];
        // tenta converter número
        if (val !== '' && !isNaN(val) && h !== 'cpf_cnpj' && h !== 'placa' && h !== 'telefone' && h !== 'cep') {
          obj[h] = Number(val);
        } else if (val === 'true') {
          obj[h] = true;
        } else if (val === 'false') {
          obj[h] = false;
        } else {
          obj[h] = val;
        }
      });
      rows.push(obj);
    }
    return rows;
  }

  async function handleFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.name.endsWith('.csv')) {
      toast.error('Selecione um arquivo CSV.');
      return;
    }

    setImportando(true);
    setResultado(null);
    try {
      const text = await file.text();
      const registros = parseCSV(text);

      if (registros.length === 0) {
        toast.error('Nenhum registro válido encontrado no CSV.');
        setImportando(false);
        return;
      }

      const config = ENTIDADES.find(en => en.value === entidade);
      const faltando = config.requiredFields.filter(f => !registros[0].hasOwnProperty(f));
      if (faltando.length > 0) {
        toast.error(`Colunas obrigatórias ausentes: ${faltando.join(', ')}`);
        setImportando(false);
        return;
      }

      // Adiciona empresa_id automaticamente se a entidade suportar
      const user = await base44.auth.me();
      const empresaId = user.empresa_id || user.id;
      const registrosComTenant = registros.map(r => {
        if (!r.empresa_id) r.empresa_id = empresaId;
        return r;
      });

      const batch = registrosComTenant.slice(0, 500);
      await base44.entities[entidade].bulkCreate(batch);

      setResultado({ total: registros.length, importados: batch.length });
      toast.success(`${batch.length} registro(s) importado(s) com sucesso!`);
      if (fileRef.current) fileRef.current.value = '';
    } catch (err) {
      toast.error('Erro ao importar: ' + (err.message || 'verifique o formato do CSV.'));
    } finally {
      setImportando(false);
    }
  }

  return (
    <div className="bg-card rounded-xl border border-border shadow-sm p-5">
      <div className="flex items-start gap-3 mb-4">
        <div className="w-10 h-10 rounded-lg bg-success/10 flex items-center justify-center flex-shrink-0">
          <FileUp className="w-5 h-5 text-success" />
        </div>
        <div className="flex-1">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold text-foreground">Importar Dados (CSV)</h3>
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-success/10 text-success font-medium">Premium</span>
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">
            Importe dados em massa via arquivo CSV. A primeira linha deve conter os nomes das colunas.
          </p>
        </div>
      </div>

      <div className="space-y-3">
        <div>
          <label className="text-xs font-medium text-muted-foreground mb-1 block">Tipo de dado</label>
          <Select value={entidade} onValueChange={v => { setEntidade(v); setResultado(null); }}>
            <SelectTrigger className="w-full sm:w-64"><SelectValue /></SelectTrigger>
            <SelectContent>
              {ENTIDADES.map(en => <SelectItem key={en.value} value={en.value}>{en.label}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <input
            ref={fileRef}
            type="file"
            accept=".csv"
            onChange={handleFile}
            disabled={importando}
            className="hidden"
            id="csv-upload"
          />
          <Button
            onClick={() => fileRef.current?.click()}
            disabled={importando}
            variant="outline"
            className="gap-2"
          >
            {importando ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
            {importando ? 'Importando...' : 'Selecionar arquivo CSV'}
          </Button>
          <span className="text-xs text-muted-foreground">
            Campos obrigatórios: {ENTIDADES.find(e => e.value === entidade)?.requiredFields.join(', ')}
          </span>
        </div>

        {resultado && (
          <div className="flex items-center gap-2 text-sm text-success bg-success/5 border border-success/20 rounded-lg px-3 py-2">
            <CheckCircle2 className="w-4 h-4" />
            {resultado.importados} registro(s) importado(s).
          </div>
        )}
      </div>
    </div>
  );
}