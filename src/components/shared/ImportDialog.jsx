import { useState, useRef } from 'react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Loader2, FileSpreadsheet, AlertCircle, CheckCircle2 } from 'lucide-react';
import { toast } from 'sonner';

const ENTIDADES = {
  Cliente: { label: 'Clientes', requiredFields: ['nome'], fields: 'nome, cpf_cnpj, email, telefone, endereco, observacoes' },
  Veiculo: { label: 'Veículos', requiredFields: ['cliente_id', 'placa', 'modelo'], fields: 'cliente_id, placa, modelo, marca, ano, renavam, chassi, cor' },
  Lead: { label: 'Leads', requiredFields: ['nome'], fields: 'nome, telefone, email, origem, servico_interesse, observacoes' },
  Cobranca: { label: 'Cobranças', requiredFields: ['processo_id', 'cliente_id', 'valor'], fields: 'processo_id, cliente_id, descricao, valor, vencimento, status' },
  Processo: { label: 'Processos', requiredFields: ['cliente_id', 'tipo_servico_id'], fields: 'numero, cliente_id, veiculo_id, tipo_servico_id, responsavel_id, status, prazo_estimado, valor_cobrado, observacoes' },
};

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

export default function ImportDialog({ open, onOpenChange, entidade, onSuccess }) {
  const [importando, setImportando] = useState(false);
  const [resultado, setResultado] = useState(null);
  const [error, setError] = useState(null);
  const fileRef = useRef(null);

  const config = ENTIDADES[entidade] || ENTIDADES.Cliente;

  async function processarArquivo(file) {
    if (!file) return;
    setImportando(true);
    setResultado(null);
    setError(null);
    try {
      const text = await file.text();
      const registros = parseCSV(text);

      if (registros.length === 0) {
        setError('Nenhum registro válido encontrado no CSV. Verifique o delimitador (vírgula ou ponto e vírgula).');
        setImportando(false);
        return;
      }

      const faltando = config.requiredFields.filter(f => !registros[0].hasOwnProperty(f));
      if (faltando.length > 0) {
        setError(`Colunas obrigatórias ausentes: ${faltando.join(', ')}`);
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

      setResultado(batch.length);
      toast.success(`${batch.length} registro(s) importado(s) com sucesso!`);
      if (onSuccess) onSuccess();
      if (fileRef.current) fileRef.current.value = '';
    } catch (err) {
      setError('Erro ao importar: ' + (err.message || 'verifique o formato do CSV.'));
    } finally {
      setImportando(false);
    }
  }

  function handleFile(e) {
    const file = e.target.files?.[0];
    if (file) processarArquivo(file);
  }

  function reset() {
    setResultado(null);
    setError(null);
    if (fileRef.current) fileRef.current.value = '';
  }

  function handleClose() {
    reset();
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) reset(); onOpenChange(v); }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Importar {config.label} (CSV)</DialogTitle>
        </DialogHeader>

        {resultado !== null ? (
          <div className="flex flex-col items-center gap-3 py-6">
            <div className="w-12 h-12 rounded-full bg-success/10 flex items-center justify-center">
              <CheckCircle2 className="w-6 h-6 text-success" />
            </div>
            <p className="text-sm font-medium text-center">
              <strong>{resultado}</strong> registro(s) de {config.label} importado(s) com sucesso!
            </p>
            <Button variant="outline" size="sm" onClick={reset}>Importar outro</Button>
          </div>
        ) : (
          <div className="space-y-4">
            <div
              onClick={() => !importando && fileRef.current?.click()}
              className="border-2 border-dashed rounded-xl p-6 text-center transition-all cursor-pointer border-border hover:border-primary/50 hover:bg-muted/30"
            >
              <input ref={fileRef} type="file" accept=".csv" onChange={handleFile} disabled={importando} className="hidden" />
              {importando ? (
                <div className="flex flex-col items-center gap-2">
                  <Loader2 className="w-8 h-8 text-primary animate-spin" />
                  <p className="text-sm font-medium">Importando...</p>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-2">
                  <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center">
                    <FileSpreadsheet className="w-6 h-6 text-primary" />
                  </div>
                  <p className="text-sm font-medium">Clique para selecionar um arquivo CSV</p>
                  <p className="text-xs text-muted-foreground">Máximo de 500 registros</p>
                </div>
              )}
            </div>

            <div className="flex items-start gap-2 p-3 rounded-lg bg-muted/30 border border-border">
              <AlertCircle className="w-4 h-4 text-muted-foreground flex-shrink-0 mt-0.5" />
              <div className="text-xs text-muted-foreground">
                <p className="font-medium text-foreground mb-0.5">Obrigatórios: {config.requiredFields.join(', ')}</p>
                <p>Colunas: {config.fields}</p>
                <p className="mt-1">Aceita delimitador vírgula ou ponto e vírgula.</p>
              </div>
            </div>

            {error && (
              <div className="flex items-start gap-2 text-sm text-destructive bg-destructive/5 border border-destructive/20 rounded-lg px-4 py-3">
                <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={handleClose}>Fechar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}