import { useState } from 'react';
import { toast } from 'sonner';
import { suggestMapping, normalize } from '@/utils/csvParser';
import { CAMPOS, ENTIDADES_IMPORTACAO } from '@/utils/camposImportacao';
import { lerPlanilha, exportarPlanilha, baixarPlanilhaModelo, mascararCpf } from '@/utils/planilhaExcel';
import { prepararImportacao, executarImportacao } from '@/utils/executarImportacao';
import { descreverErro } from '@/utils/validacaoImportacao';

function sugerirMapeamento(headers, fields) {
  const mapping = suggestMapping(headers, fields);
  headers.forEach((h) => {
    const exato = fields.find((f) => normalize(CAMPOS[f]?.titulo) === normalize(h));
    if (exato) {
      Object.keys(mapping).forEach((k) => { if (mapping[k] === exato) mapping[k] = ''; });
      mapping[h] = exato;
    }
  });
  return mapping;
}

export default function useImportacao(entidade, onSuccess) {
  const config = ENTIDADES_IMPORTACAO[entidade] || ENTIDADES_IMPORTACAO.Cliente;
  const [step, setStep] = useState('upload');
  const [headers, setHeaders] = useState([]);
  const [rows, setRows] = useState([]);
  const [mapping, setMapping] = useState({});
  const [linhas, setLinhas] = useState([]);
  const [acaoDuplicados, setAcaoDuplicados] = useState('ignorar');
  const [processando, setProcessando] = useState(false);
  const [resultado, setResultado] = useState(null);
  const [error, setError] = useState(null);

  const mapeados = Object.values(mapping).filter(Boolean);
  const faltando = config.requiredFields.filter((f) => !mapeados.includes(f));

  function reset() {
    setStep('upload'); setHeaders([]); setRows([]); setMapping({}); setLinhas([]);
    setAcaoDuplicados('ignorar'); setResultado(null); setError(null);
  }

  async function executar(fn) {
    setProcessando(true);
    setError(null);
    try { await fn(); } catch (e) { setError(e.message || 'Não foi possível processar a planilha.'); } finally { setProcessando(false); }
  }

  const analisar = (rs = rows, mp = mapping) => executar(async () => {
    setLinhas(await prepararImportacao({ entidade, config, rows: rs, mapping: mp }));
    setStep('preview');
  });

  const carregarArquivo = (file) => executar(async () => {
    const { headers: hs, rows: rs } = await lerPlanilha(file);
    if (!rs.length) throw new Error('Nenhuma linha com dados foi encontrada na planilha.');
    const mp = sugerirMapeamento(hs, config.fields);
    setHeaders(hs); setRows(rs); setMapping(mp);
    const falta = config.requiredFields.filter((f) => !Object.values(mp).includes(f));
    if (falta.length) { setStep('mapping'); return; }
    setLinhas(await prepararImportacao({ entidade, config, rows: rs, mapping: mp }));
    setStep('preview');
  });

  const confirmar = () => executar(async () => {
    const r = await executarImportacao({ entidade, linhas, acaoDuplicados });
    setResultado(r);
    setStep('result');
    toast.success(`${r.criados} registro(s) importado(s)${r.atualizados ? ` e ${r.atualizados} atualizado(s)` : ''}.`);
    if (onSuccess) onSuccess();
  });

  const baixarErros = () => exportarPlanilha({
    arquivo: `erros-importacao-${entidade.toLowerCase()}.xlsx`,
    aba: 'Erros',
    colunas: [
      { titulo: 'Linha', tipo: 'numero', valor: (e) => e.linha },
      { titulo: 'Problema', valor: (e) => descreverErro(e) },
      { titulo: 'Valor encontrado', valor: (e) => (e.campo === 'cpf_cnpj' ? mascararCpf(e.valor) : e.valor) },
    ],
    linhas: linhas.flatMap((l) => l.erros.map((e) => ({ ...e, linha: l.linha }))),
  });

  return {
    config, step, setStep, headers, rows, mapping, setMapping, linhas, faltando,
    acaoDuplicados, setAcaoDuplicados, processando, resultado, error,
    reset, carregarArquivo, analisar, confirmar, baixarErros,
    baixarModelo: () => baixarPlanilhaModelo(entidade, config),
  };
}