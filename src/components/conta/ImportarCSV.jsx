import { useState, useRef } from 'react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Upload, Loader2, FileUp, CheckCircle2, FileSpreadsheet, AlertCircle } from 'lucide-react';
import { toast } from 'sonner';

const ENTIDADES = [
  { value: 'Cliente', label: 'Clientes', requiredFields: ['nome'], fields: 'nome, cpf_cnpj, email, telefone, endereco, observacoes' },
  { value: 'Veiculo', label: 'Veículos', requiredFields: ['cliente_id', 'placa', 'modelo'], fields: 'cliente_id, placa, modelo, marca, ano, renavam, chassi, cor' },
  { value: 'Lead', label: 'Leads', requiredFields: ['nome'], fields: 'nome, telefone, email, origem, servico_interesse, observacoes' },
  { value: 'Cobranca', label: 'Cobranças', requiredFields: ['processo_id', 'cliente_id', 'valor'], fields: 'processo_id, cliente_id, descricao, valor, vencimento, status' },
  { value: 'Processo', label: 'Processos', requiredFields: ['cliente_id', 'tipo_servico_id'], fields: 'numero, cliente_id, veiculo_id, tipo_servico_id, responsavel_id, status, prazo_estimado, valor_cobrado, observacoes' },
];

const TEXT_FIELDS = ['cpf_cnpj', 'placa', 'telefone', 'cep', 'renavam', 'chassi', 'numero', 'prazo_estimado', 'vencimento', 'data_pagamento'];

function detectDelimiter(text) {
  const firstLine = text.split(/\r?\n/)[0] || '';
  return firstLine.includes(';') ? ';' : ',';
}

function parseCSVLine(line, delim) {
  const result = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') { current += '"'; i++; }
      else if (ch === '"') inQuotes = false;
      else current += ch;
    } else {
      if (ch === '"') inQuotes = true;
      else if (ch === delim) { result.push(current); current = ''; }
      else current += ch;
    }
  }
  result.push(current);
  return result.map(v => v.trim());
}

export default function ImportarCSV() {
  const [entidade, setEntidade] = useState('Cliente');
  const [importando, setImportando] = useState(false);
  const [resultado, setResultado] = useState(null);
  const [dragOver, setDragOver] = useState(false);
  const fileRef = useRef(null);

  function parseCSV(text) {
    const delim = detectDelimiter(text);
    const lines = text.trim().split(/\r?\n/);
    if (lines.length < 2) return [];
    const headers = parseCSVLine(lines[0], delim);
    const rows = [];
    for (let i = 1; i < lines.length; i++) {
      if (!lines[i].trim()) continue;
      const values = parseCSVLine(lines[i], delim);
      if (values.length !== headers.length) continue;
      const obj = {};
      headers.forEach((h, idx) => {
        const val = values[idx];
        if (val !== '' && !isNaN(val) && !TEXT_FIELDS.includes(h)) {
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

  async function processarArquivo(file) {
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

      const user = await base44.auth.me();
      const empresaId = user.empresa_id || user.id;
      const registrosComTenant = registros.map(r => {
        if (!r.empresa_id) r.empresa_id = empresaId;
        return r;
      });

      const batch = registrosComTenant.slice(0, 500);
      await base44.entities[entidade].bulkCreate(batch);

      setResultado({ total: registros.length, importados: batch.length, entidade: config.label });
      toast.success(`${batch.length} registro(s) importado(s) com sucesso!`);
      if (fileRef.current) fileRef.current.value = '';
    } catch (err) {
      toast.error('Erro ao importar: ' + (err.message || 'verifique o formato do CSV.'));
    } finally {
      setImportando(false);
    }
  }

  function handleFile(e) {
    const file = e.target.files?.[0];
    if (file) processarArquivo(file);
  }

  function handleDrop(e) {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) processarArquivo(file);
  }

  const configAtual = ENTIDADES.find(e => e.value === entidade);

  return (
    <div className="bg-card rounded-xl border border-border shadow-sm overflow-hidden">
      <div className="flex items-start gap-3 p-5 border-b border-border">
        <div className="w-10 h-10 rounded-lg bg-success/10 flex items-center justify-center flex-shrink-0">
          <FileUp className="w-5 h-5 text-success" />
        </div>
        <div className="flex-1">
          <h3 className="text-sm font-semibold text-foreground">Importar Dados (CSV)</h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            Importe dados em massa via arquivo CSV. A primeira linha deve conter os nomes das colunas.
          </p>
        </div>
      </div>

      <div className="p-5 space-y-4">
        <div>
          <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Tipo de dado</label>
          <Select value={entidade} onValueChange={v => { setEntidade(v); setResultado(null); }}>
            <SelectTrigger className="w-full sm:w-64"><SelectValue /></SelectTrigger>
            <SelectContent>
              {ENTIDADES.map(en => <SelectItem key={en.value} value={en.value}>{en.label}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>

        <div
          onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={handleDrop}
          className={`border-2 border-dashed rounded-xl p-6 text-center transition-all cursor-pointer ${
            dragOver ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50 hover:bg-muted/30'
          }`}
          onClick={() => fileRef.current?.click()}
        >
          <input
            ref={fileRef}
            type="file"
            accept=".csv"
            onChange={handleFile}
            disabled={importando}
            className="hidden"
          />
          {importando ? (
            <div className="flex flex-col items-center gap-2">
              <Loader2 className="w-8 h-8 text-primary animate-spin" />
              <p className="text-sm font-medium text-foreground">Importando...</p>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2">
              <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center">
                <FileSpreadsheet className="w-6 h-6 text-primary" />
              </div>
              <p className="text-sm font-medium text-foreground">Clique ou arraste um arquivo CSV</p>
              <p className="text-xs text-muted-foreground">Máximo de 500 registros por importação</p>
            </div>
          )}
        </div>

        <div className="flex items-start gap-2 p-3 rounded-lg bg-muted/30 border border-border">
          <AlertCircle className="w-4 h-4 text-muted-foreground flex-shrink-0 mt-0.5" />
          <div className="text-xs text-muted-foreground">
            <p className="font-medium text-foreground mb-0.5">Campos obrigatórios: {configAtual.requiredFields.join(', ')}</p>
            <p>Colunas disponíveis: {configAtual.fields}</p>
          </div>
        </div>

        {resultado && (
          <div className="flex items-center gap-2 text-sm text-success bg-success/5 border border-success/20 rounded-lg px-4 py-3">
            <CheckCircle2 className="w-4 h-4" />
            <span><strong>{resultado.importados}</strong> registro(s) de {resultado.entidade} importado(s) com sucesso!</span>
          </div>
        )}
      </div>
    </div>
  );
}