const TEXT_FIELDS = ['cpf_cnpj', 'placa', 'telefone', 'cep', 'renavam', 'chassi', 'numero', 'prazo_estimado', 'vencimento', 'data_pagamento', 'cliente_id', 'veiculo_id', 'tipo_servico_id', 'responsavel_id', 'processo_id', 'email', 'nome', 'endereco', 'observacoes', 'descricao', 'status', 'origem', 'servico_interesse', 'marca', 'modelo', 'cor', 'chassi', 'operador', 'ficha', 'cidade', 'contato', 'placa', 'renavam', 'chassis', 'pgu_registro', 'nome_cliente', 'assinatura_cliente'];

const NUMBER_FIELDS = ['valor', 'valor_cobrado', 'valor_pago', 'valor_total', 'desconto', 'total', 'preco_padrao', 'taxa_operacional', 'ano'];

function parseBrazilianNumber(val) {
  if (val === '' || val == null) return null;
  let s = String(val).trim().replace(/[R$\s]/gi, '');
  if (s === '') return null;
  if (s.includes(',') || /^-?\d{1,3}(\.\d{3})+$/.test(s)) {
    s = s.replace(/\./g, '').replace(',', '.');
  }
  const num = Number(s);
  return isNaN(num) ? null : num;
}

export function detectDelimiter(text) {
  const firstLine = text.split(/\r?\n/)[0] || '';
  return firstLine.includes(';') ? ';' : ',';
}

export function parseCSVLine(line, delim) {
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

export function parseCSV(text) {
  // Remover BOM (Byte Order Mark) do início do arquivo
  const cleanText = text.replace(/^\ufeff/, '');
  const delim = detectDelimiter(cleanText);
  const lines = cleanText.trim().split(/\r?\n/);
  if (lines.length < 2) return { headers: [], rows: [] };
  const headers = parseCSVLine(lines[0], delim);
  const rows = [];
  for (let i = 1; i < lines.length; i++) {
    if (!lines[i].trim()) continue;
    const values = parseCSVLine(lines[i], delim);
    const obj = {};
    headers.forEach((h, idx) => {
      obj[h] = values[idx] ?? '';
    });
    rows.push(obj);
  }
  return { headers, rows };
}

export function normalize(str) {
  return (str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');
}

const ALIASES = {
  nome: ['nome', 'nomecompleto', 'razaosocial', 'razaosocial', 'nomecliente', 'clientenome', 'nomedocliente', 'titular'],
  cpf_cnpj: ['cpfcnpj', 'cpf', 'cnpj', 'cpfcnpf', 'documentocadastro', 'cpfcnpf', 'doc'],
  email: ['email', 'e-mail', 'mail', 'emailcliente', 'correio'],
  telefone: ['telefone', 'tel', 'fone', 'whatsapp', 'celular', 'celular', 'telefonecliente'],
  endereco: ['endereco', 'end', 'logradouro', 'rua', 'endereco cliente'],
  observacoes: ['observacoes', 'observacao', 'obs', 'comentarios', 'nota', 'observacoescliente'],
  placa: ['placa', 'placaveiculo', 'placa veiculo'],
  modelo: ['modelo', 'modeloveiculo', 'descricao modelo', 'modelodoveiculo'],
  marca: ['marca', 'fabricante', 'modelomarca'],
  ano: ['ano', 'anoveiculo', 'anofabricacao', 'ano de fabricacao'],
  renavam: ['renavam', 'renavam'],
  chassi: ['chassi', 'chassis', 'chave'],
  cor: ['cor', 'cormarca'],
  origem: ['origem', 'origemdolead', 'canal', 'origem_lead'],
  servico_interesse: ['servicointeresse', 'servico', 'tipo_servico', 'servicodesejado', 'interesse'],
  valor: ['valor', 'valorcobranca', 'valorpago', 'preco', 'valor processo'],
  descricao: ['descricao', 'desc', 'detalhe', 'detalhes'],
  vencimento: ['vencimento', 'datavencimento', 'data_vencimento', 'venc'],
  data_pagamento: ['datapagamento', 'data_pagamento', 'pagoem', 'data pago'],
  status: ['status', 'situacao', 'estado'],
  processo_id: ['processo_id', 'processoid', 'idprocesso', 'processo'],
  cliente_id: ['cliente_id', 'clienteid', 'idcliente', 'cliente'],
  nome_cliente: ['nome_cliente', 'nomecliente', 'clientenome', 'clientenome', 'nomedocliente', 'cliente_nome'],
  servico_id: ['servico_id', 'servicoid', 'idservico', 'servico'],
  file_url: ['file_url', 'fileurl', 'arquivo_url', 'arquivourl', 'url', 'link_arquivo', 'arquivo'],
  veiculo_id: ['veiculo_id', 'veiculoid', 'idveiculo', 'veiculo'],
  tipo_servico_id: ['tipo_servico_id', 'tiposervicoid', 'idtiposervico', 'tiposervico'],
  responsavel_id: ['responsavel_id', 'responsavelid', 'idresponsavel', 'responsavel'],
  prazo_estimado: ['prazo_estimado', 'prazo', 'data_prazo', 'prazo_estimado_data'],
  valor_cobrado: ['valor_cobrado', 'valorcobrado', 'valor final', 'valorfinal', 'preco'],
  numero: ['numero', 'numeroprocesso', 'numero_processo', 'protocolo', 'numprocesso'],
};

export function suggestMapping(csvHeaders, entityFields) {
  const mapping = {};
  const usedFields = new Set();

  csvHeaders.forEach((header) => {
    const normHeader = normalize(header);
    let bestField = '';
    let bestScore = 0;

    entityFields.forEach((field) => {
      if (usedFields.has(field)) return;
      const normField = normalize(field);

      let score = 0;
      if (normHeader === normField) score = 100;
      else if (normHeader.includes(normField)) score = 80;
      else if (normField.includes(normHeader)) score = 70;

      const aliases = ALIASES[field] || [];
      for (const alias of aliases) {
        const normAlias = normalize(alias);
        if (normHeader === normAlias) { score = 90; break; }
        if (normHeader.includes(normAlias) && normAlias.length > 3) { score = Math.max(score, 75); break; }
        if (normAlias.includes(normHeader) && normHeader.length > 3) { score = Math.max(score, 60); break; }
      }

      if (score > bestScore) {
        bestScore = score;
        bestField = field;
      }
    });

    if (bestField && bestScore >= 60) {
      mapping[header] = bestField;
      usedFields.add(bestField);
    } else {
      mapping[header] = '';
    }
  });

  return mapping;
}

export function applyMapping(rows, mapping) {
  return rows.map(row => {
    const mapped = {};
    Object.entries(mapping).forEach(([csvCol, entityField]) => {
      if (entityField && row[csvCol] !== undefined) {
        const val = row[csvCol];
        if (NUMBER_FIELDS.includes(entityField)) {
          const num = parseBrazilianNumber(val);
          if (num !== null) mapped[entityField] = num;
        } else if (val === 'true') {
          mapped[entityField] = true;
        } else if (val === 'false') {
          mapped[entityField] = false;
        } else {
          mapped[entityField] = String(val);
        }
      }
    });
    return mapped;
  });
}