import { useState, useRef } from 'react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Loader2, FileSpreadsheet, AlertCircle, CheckCircle2, ArrowRight } from 'lucide-react';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { parseCSV, suggestMapping, applyMapping } from '@/utils/csvParser';

const ENTIDADES = {
  Cliente: { label: 'Clientes', requiredFields: ['nome'], fields: ['nome', 'cpf_cnpj', 'email', 'telefone', 'endereco', 'observacoes'] },
  Veiculo: { label: 'Veículos', requiredFields: ['cliente_id', 'placa', 'modelo'], fields: ['cliente_id', 'placa', 'modelo', 'marca', 'ano', 'renavam', 'chassi', 'cor'] },
  Lead: { label: 'Leads', requiredFields: ['nome'], fields: ['nome', 'telefone', 'email', 'origem', 'servico_interesse', 'observacoes'] },
  Cobranca: { label: 'Cobranças', requiredFields: [], fields: ['processo_id', 'cliente_id', 'descricao', 'valor', 'valor_pago', 'vencimento', 'data_pagamento', 'status', 'observacoes'] },
  Processo: { label: 'Processos', requiredFields: [], fields: ['numero', 'cliente_id', 'nome_cliente', 'veiculo_id', 'servico_id', 'tipo_servico_id', 'tipo_servico_ids', 'servico_descricao', 'responsavel_id', 'status', 'prazo_estimado', 'valor_cobrado', 'valor_pago', 'valor_total', 'data_servico', 'placa_veiculo', 'nome_veiculo', 'observacoes'] },
  Documento: { label: 'Documentos', requiredFields: ['nome'], fields: ['nome', 'tipo', 'cliente_id', 'nome_cliente', 'processo_id', 'servico_id', 'file_url', 'status', 'observacoes', 'obrigatorio', 'solicitado_em', 'enviado_em'] },
};

export default function ImportDialog({ open, onOpenChange, entidade, onSuccess }) {
  const [step, setStep] = useState('upload');
  const [csvHeaders, setCsvHeaders] = useState([]);
  const [csvRows, setCsvRows] = useState([]);
  const [mapping, setMapping] = useState({});
  const [importando, setImportando] = useState(false);
  const [resultado, setResultado] = useState(null);
  const [error, setError] = useState(null);
  const fileRef = useRef(null);

  const config = ENTIDADES[entidade] || ENTIDADES.Cliente;

  function reset() {
    setStep('upload');
    setCsvHeaders([]);
    setCsvRows([]);
    setMapping({});
    setResultado(null);
    setError(null);
    if (fileRef.current) fileRef.current.value = '';
  }

  function handleClose() {
    reset();
    onOpenChange(false);
  }

  async function handleFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;

    setError(null);
    setResultado(null);
    try {
      const text = await file.text();
      const { headers, rows } = parseCSV(text);

      if (rows.length === 0) {
        setError('Nenhum registro válido encontrado no CSV. Verifique o delimitador (vírgula ou ponto e vírgula).');
        return;
      }

      const suggested = suggestMapping(headers, config.fields);
      setCsvHeaders(headers);
      setCsvRows(rows);
      setMapping(suggested);
      const mappedFieldsList = Object.values(suggested).filter(Boolean);
      const missing = config.requiredFields.filter(f => !mappedFieldsList.includes(f));
      if (missing.length === 0) {
        await runImport(rows, suggested);
      } else {
        setStep('mapping');
      }
    } catch (err) {
      setError('Erro ao ler arquivo: ' + (err.message || 'verifique o formato.'));
    }
  }

  function updateMapping(csvCol, entityField) {
    setMapping(prev => ({ ...prev, [csvCol]: entityField }));
  }

  const mappedFields = Object.values(mapping).filter(Boolean);
  const missingRequired = config.requiredFields.filter(f => !mappedFields.includes(f));

  async function confirmarImportacao() {
    if (missingRequired.length > 0) {
      setError(`Mapeie os campos obrigatórios: ${missingRequired.join(', ')}`);
      return;
    }
    await runImport(csvRows, mapping);
  }

  async function runImport(rows, mappingObj) {
    setImportando(true);
    setError(null);
    try {
      const mappedRows = applyMapping(rows, mappingObj);
      const user = await base44.auth.me();
      const empresaId = user.empresa_id || user.id;

      // Resolver nomes de clientes para IDs reais (Processo, Documento)
      if (['Processo', 'Documento'].includes(entidade)) {
        let clientesExistentes = [];
        try {
          clientesExistentes = await base44.entities.Cliente.list();
        } catch { /* sem permissão, segue sem resolução */ }
        const porId = new Set(clientesExistentes.map(c => c.id));
        const porNome = {};
        clientesExistentes.forEach(c => {
          if (c.nome) porNome[c.nome.trim().toLowerCase()] = c;
        });
        mappedRows.forEach(r => {
          const nomeCli = r.nome_cliente?.trim();
          if (nomeCli) {
            const match = porNome[nomeCli.toLowerCase()];
            if (match) {
              r.cliente_id = match.id;
            }
          }
          // Se cliente_id não bate com nenhum cliente real, preservar nome como referência
          if (r.cliente_id && !porId.has(r.cliente_id)) {
            if (!r.nome_cliente) r.nome_cliente = `Cliente ${r.cliente_id.slice(-6).toUpperCase()}`;
            r.cliente_id = '';
          }
        });
      }

      // Processo: preservar ID antigo como servico_id e normalizar status legado
      if (entidade === 'Processo') {
        const STATUS_MAP = { concluido: 'finalizado', concluida: 'finalizado', cancelada: 'cancelado', pendente: 'aguardando_docs' };
        mappedRows.forEach((r, idx) => {
          const rawId = rows[idx]?.id || rows[idx]?.Id || rows[idx]?.ID;
          if (rawId && !r.servico_id) {
            r.servico_id = rawId;
          }
          delete r.id;
          if (r.status && STATUS_MAP[r.status]) {
            r.status = STATUS_MAP[r.status];
          }
        });
      }

      // Vincular documentos ao processo correto (por servico_id ou cliente_id)
      if (entidade === 'Documento') {
        let processosExistentes = [];
        try {
          processosExistentes = await base44.entities.Processo.list('-created_date', 500);
        } catch { /* sem permissão */ }
        if (processosExistentes.length > 0) {
          // Mapa: servico_id (ID antigo do processo) → processo real
          const porServicoId = {};
          // Mapa: cliente_id → processo mais recente
          const porClienteId = {};
          processosExistentes.forEach(p => {
            if (p.servico_id) porServicoId[p.servico_id] = p;
            if (p.cliente_id) porClienteId[p.cliente_id] = p;
          });
          mappedRows.forEach(r => {
            // 1ª tentativa: matching por servico_id (ID antigo do processo)
            if (r.servico_id && porServicoId[r.servico_id]) {
              const proc = porServicoId[r.servico_id];
              r.processo_id = proc.id;
              if (!r.cliente_id && proc.cliente_id) {
                r.cliente_id = proc.cliente_id;
              }
              if (!r.nome_cliente && proc.nome_cliente) {
                r.nome_cliente = proc.nome_cliente;
              }
            }
            // 2ª tentativa: matching por cliente_id
            else if (r.cliente_id && porClienteId[r.cliente_id]) {
              const proc = porClienteId[r.cliente_id];
              r.processo_id = proc.id;
              if (!r.nome_cliente && proc.nome_cliente) {
                r.nome_cliente = proc.nome_cliente;
              }
            }
          });
        }
      }

      const registrosComTenant = mappedRows.map(r => {
        if (!r.empresa_id) r.empresa_id = empresaId;
        return r;
      });

      const batch = registrosComTenant.slice(0, 500);
      const criados = await base44.entities[entidade].bulkCreate(batch);

      // Processo: criar cobranças automaticamente para processos com dados financeiros
      if (entidade === 'Processo' && Array.isArray(criados)) {
        const cobrancasParaCriar = [];
        criados.forEach((p, idx) => {
          const row = batch[idx];
          const valorTotal = row.valor_total || row.valor_cobrado;
          const valorPago = row.valor_pago || 0;
          if (valorTotal && valorTotal > 0) {
            const jaPago = valorPago >= valorTotal;
            cobrancasParaCriar.push({
              empresa_id: empresaId,
              processo_id: p.id,
              cliente_id: p.cliente_id || '',
              descricao: `Processo #${p.numero || p.id.slice(-6).toUpperCase()}`,
              valor: valorTotal,
              valor_pago: jaPago ? valorTotal : (valorPago > 0 ? valorPago : undefined),
              vencimento: row.data_servico || undefined,
              status: jaPago ? 'pago' : (row.status === 'concluido' || row.status === 'finalizado' ? 'pago' : 'pendente'),
              data_pagamento: jaPago ? (row.data_servico || format(new Date(), 'yyyy-MM-dd')) : undefined,
            });
          }
        });
        if (cobrancasParaCriar.length > 0) {
          try {
            await base44.entities.Cobranca.bulkCreate(cobrancasParaCriar);
          } catch { /* ignora erro de cobranças, processo já foi importado */ }
        }
      }

      setResultado(batch.length);
      setStep('result');
      toast.success(`${batch.length} registro(s) importado(s) com sucesso!`);
      if (onSuccess) onSuccess();
    } catch (err) {
      setError('Erro ao importar: ' + (err.message || 'verifique os dados do CSV.'));
      setStep('mapping');
    } finally {
      setImportando(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) reset(); onOpenChange(v); }}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Importar {config.label} (CSV)</DialogTitle>
        </DialogHeader>

        {step === 'result' ? (
          <div className="flex flex-col items-center gap-3 py-6">
            <div className="w-12 h-12 rounded-full bg-success/10 flex items-center justify-center">
              <CheckCircle2 className="w-6 h-6 text-success" />
            </div>
            <p className="text-sm font-medium text-center">
              <strong>{resultado}</strong> registro(s) de {config.label} importado(s) com sucesso!
            </p>
            <Button variant="outline" size="sm" onClick={reset}>Importar outro</Button>
          </div>
        ) : step === 'mapping' ? (
          <div className="space-y-4">
            <div className="text-xs text-muted-foreground">
              Relacione as colunas do seu arquivo CSV com os campos do sistema. O mapeamento foi sugerido automaticamente — ajuste se necessário.
            </div>
            <div className="max-h-[340px] overflow-y-auto space-y-2 scrollbar-thin pr-1">
              {csvHeaders.map((header) => (
                <div key={header} className="flex items-center gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-mono text-muted-foreground truncate bg-muted/40 rounded px-2 py-1.5 border border-border">
                      {header}
                    </div>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <Select value={mapping[header] || ''} onValueChange={(v) => updateMapping(header, v)}>
                      <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="— não importar —" /></SelectTrigger>
                      <SelectContent>
                        {config.fields.map(f => (
                          <SelectItem key={f} value={f} className="text-xs">{f}</SelectItem>
                        ))}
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

            <div className="text-xs text-muted-foreground">
              {csvRows.length} registro(s) detectados. Máximo de 500 por importação.
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div
              onClick={() => !importando && fileRef.current?.click()}
              className="border-2 border-dashed rounded-xl p-6 text-center transition-all cursor-pointer border-border hover:border-primary/50 hover:bg-muted/30"
            >
              <input ref={fileRef} type="file" accept=".csv" onChange={handleFile} disabled={importando} className="hidden" />
              <div className="flex flex-col items-center gap-2">
                <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center">
                  <FileSpreadsheet className="w-6 h-6 text-primary" />
                </div>
                <p className="text-sm font-medium">Clique para selecionar um arquivo CSV</p>
                <p className="text-xs text-muted-foreground">Aceita vírgula ou ponto e vírgula</p>
              </div>
            </div>

            <div className="flex items-start gap-2 p-3 rounded-lg bg-muted/30 border border-border">
              <AlertCircle className="w-4 h-4 text-muted-foreground flex-shrink-0 mt-0.5" />
              <div className="text-xs text-muted-foreground">
                <p className="font-medium text-foreground mb-0.5">Obrigatórios: {config.requiredFields.join(', ')}</p>
                <p>Após o upload, você poderá mapear as colunas do arquivo com os campos do sistema.</p>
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
          {step === 'mapping' ? (
            <>
              <Button variant="outline" onClick={reset}>Voltar</Button>
              <Button onClick={confirmarImportacao} disabled={importando || missingRequired.length > 0}>
                {importando ? <Loader2 className="w-4 h-4 animate-spin mr-1" /> : null}
                {importando ? 'Importando...' : `Importar ${csvRows.length} registro(s)`}
              </Button>
            </>
          ) : (
            <Button variant="outline" onClick={handleClose}>Fechar</Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}