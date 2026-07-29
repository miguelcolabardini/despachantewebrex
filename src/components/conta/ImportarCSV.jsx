import { useState, useRef } from 'react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Loader2, FileUp, CheckCircle2, FileSpreadsheet, AlertCircle, ArrowRight } from 'lucide-react';
import { toast } from 'sonner';
import { parseCSV, suggestMapping, applyMapping } from '@/utils/csvParser';

const ENTIDADES = [
  { value: 'Cliente', label: 'Clientes', requiredFields: ['nome'], fields: ['nome', 'cpf_cnpj', 'email', 'telefone', 'endereco', 'observacoes'] },
  { value: 'Veiculo', label: 'Veículos', requiredFields: ['cliente_id', 'placa', 'modelo'], fields: ['cliente_id', 'placa', 'modelo', 'marca', 'ano', 'renavam', 'chassi', 'cor'] },
  { value: 'Lead', label: 'Leads', requiredFields: ['nome'], fields: ['nome', 'telefone', 'email', 'origem', 'servico_interesse', 'observacoes'] },
  { value: 'Cobranca', label: 'Cobranças', requiredFields: ['processo_id', 'cliente_id', 'valor'], fields: ['processo_id', 'cliente_id', 'descricao', 'valor', 'vencimento', 'status'] },
  { value: 'Processo', label: 'Processos', requiredFields: ['cliente_id', 'tipo_servico_id'], fields: ['numero', 'cliente_id', 'veiculo_id', 'tipo_servico_id', 'responsavel_id', 'status', 'prazo_estimado', 'valor_cobrado', 'observacoes'] },
];

export default function ImportarCSV() {
  const [entidade, setEntidade] = useState('Cliente');
  const [step, setStep] = useState('upload');
  const [csvHeaders, setCsvHeaders] = useState([]);
  const [csvRows, setCsvRows] = useState([]);
  const [mapping, setMapping] = useState({});
  const [importando, setImportando] = useState(false);
  const [resultado, setResultado] = useState(null);
  const [error, setError] = useState(null);
  const [dragOver, setDragOver] = useState(false);
  const fileRef = useRef(null);

  const configAtual = ENTIDADES.find(e => e.value === entidade);

  function reset() {
    setStep('upload');
    setCsvHeaders([]);
    setCsvRows([]);
    setMapping({});
    setResultado(null);
    setError(null);
    if (fileRef.current) fileRef.current.value = '';
  }

  async function processarArquivo(file) {
    if (!file.name.endsWith('.csv')) {
      toast.error('Selecione um arquivo CSV.');
      return;
    }
    setError(null);
    setResultado(null);
    try {
      const text = await file.text();
      const { headers, rows } = parseCSV(text);

      if (rows.length === 0) {
        setError('Nenhum registro válido encontrado no CSV.');
        return;
      }

      const suggested = suggestMapping(headers, configAtual.fields);
      setCsvHeaders(headers);
      setCsvRows(rows);
      setMapping(suggested);
      setStep('mapping');
    } catch (err) {
      setError('Erro ao ler arquivo: ' + (err.message || 'verifique o formato.'));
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

  function updateMapping(csvCol, entityField) {
    setMapping(prev => ({ ...prev, [csvCol]: entityField }));
  }

  const mappedFields = Object.values(mapping).filter(Boolean);
  const missingRequired = configAtual.requiredFields.filter(f => !mappedFields.includes(f));

  async function confirmarImportacao() {
    if (missingRequired.length > 0) {
      setError(`Mapeie os campos obrigatórios: ${missingRequired.join(', ')}`);
      return;
    }
    setImportando(true);
    setError(null);
    try {
      const mappedRows = applyMapping(csvRows, mapping);
      const user = await base44.auth.me();
      const empresaId = user.empresa_id || user.id;
      const registrosComTenant = mappedRows.map(r => {
        if (!r.empresa_id) r.empresa_id = empresaId;
        return r;
      });
      const batch = registrosComTenant.slice(0, 500);
      await base44.entities[entidade].bulkCreate(batch);
      setResultado({ total: csvRows.length, importados: batch.length, entidade: configAtual.label });
      setStep('result');
      toast.success(`${batch.length} registro(s) importado(s) com sucesso!`);
      if (fileRef.current) fileRef.current.value = '';
    } catch (err) {
      setError('Erro ao importar: ' + (err.message || 'verifique os dados do CSV.'));
    } finally {
      setImportando(false);
    }
  }

  return (
    <div className="bg-card rounded-xl border border-border shadow-sm overflow-hidden">
      <div className="flex items-start gap-3 p-5 border-b border-border">
        <div className="w-10 h-10 rounded-lg bg-success/10 flex items-center justify-center flex-shrink-0">
          <FileUp className="w-5 h-5 text-success" />
        </div>
        <div className="flex-1">
          <h3 className="text-sm font-semibold text-foreground">Importar Dados (CSV)</h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            Importe dados em massa via arquivo CSV. Após o upload, você mapeia as colunas do arquivo com os campos do sistema.
          </p>
        </div>
      </div>

      <div className="p-5 space-y-4">
        <div>
          <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Tipo de dado</label>
          <Select value={entidade} onValueChange={v => { setEntidade(v); reset(); }}>
            <SelectTrigger className="w-full sm:w-64"><SelectValue /></SelectTrigger>
            <SelectContent>
              {ENTIDADES.map(en => <SelectItem key={en.value} value={en.value}>{en.label}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>

        {step === 'upload' && (
          <>
            <div
              onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={handleDrop}
              className={`border-2 border-dashed rounded-xl p-6 text-center transition-all cursor-pointer ${
                dragOver ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50 hover:bg-muted/30'
              }`}
              onClick={() => fileRef.current?.click()}
            >
              <input ref={fileRef} type="file" accept=".csv" onChange={handleFile} disabled={importando} className="hidden" />
              <div className="flex flex-col items-center gap-2">
                <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center">
                  <FileSpreadsheet className="w-6 h-6 text-primary" />
                </div>
                <p className="text-sm font-medium text-foreground">Clique ou arraste um arquivo CSV</p>
                <p className="text-xs text-muted-foreground">Aceita vírgula ou ponto e vírgula</p>
              </div>
            </div>

            <div className="flex items-start gap-2 p-3 rounded-lg bg-muted/30 border border-border">
              <AlertCircle className="w-4 h-4 text-muted-foreground flex-shrink-0 mt-0.5" />
              <div className="text-xs text-muted-foreground">
                <p className="font-medium text-foreground mb-0.5">Campos obrigatórios: {configAtual.requiredFields.join(', ')}</p>
                <p>Colunas disponíveis: {configAtual.fields.join(', ')}</p>
              </div>
            </div>
          </>
        )}

        {step === 'mapping' && (
          <>
            <div className="text-xs text-muted-foreground">
              Relacione as colunas do seu arquivo com os campos do sistema. O mapeamento foi sugerido automaticamente — ajuste se necessário.
            </div>
            <div className="max-h-[300px] overflow-y-auto space-y-2 scrollbar-thin pr-1">
              {csvHeaders.map(header => (
                <div key={header} className="flex items-center gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-mono text-muted-foreground truncate bg-muted/40 rounded px-2 py-1.5 border border-border">
                      {header}
                    </div>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <Select value={mapping[header] || ''} onValueChange={v => updateMapping(header, v)}>
                      <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="— não importar —" /></SelectTrigger>
                      <SelectContent>
                        {configAtual.fields.map(f => <SelectItem key={f} value={f} className="text-xs">{f}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              ))}
            </div>

            {missingRequired.length > 0 && (
              <div className="flex items-start gap-2 text-xs text-warning bg-warning/5 border border-warning/20 rounded-lg px-3 py-2">
                <AlertCircle className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
                <span>Campos obrigatórios sem mapeamento: <strong>{missingRequired.join(', ')}</strong></span>
              </div>
            )}

            {error && (
              <div className="flex items-start gap-2 text-xs text-destructive bg-destructive/5 border border-destructive/20 rounded-lg px-3 py-2">
                <AlertCircle className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <div className="flex items-center justify-between">
              <Button variant="outline" size="sm" onClick={reset}>Voltar</Button>
              <span className="text-xs text-muted-foreground">{csvRows.length} registro(s) detectados</span>
              <Button size="sm" onClick={confirmarImportacao} disabled={importando || missingRequired.length > 0}>
                {importando ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" /> : null}
                {importando ? 'Importando...' : `Importar ${csvRows.length} registro(s)`}
              </Button>
            </div>
          </>
        )}

        {step === 'result' && resultado && (
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm text-success bg-success/5 border border-success/20 rounded-lg px-4 py-3 flex-1">
              <CheckCircle2 className="w-4 h-4" />
              <span><strong>{resultado.importados}</strong> registro(s) de {resultado.entidade} importado(s) com sucesso!</span>
            </div>
            <Button variant="outline" size="sm" onClick={reset}>Importar outro</Button>
          </div>
        )}

        {step === 'upload' && error && (
          <div className="flex items-start gap-2 text-sm text-destructive bg-destructive/5 border border-destructive/20 rounded-lg px-4 py-3">
            <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}
      </div>
    </div>
  );
}