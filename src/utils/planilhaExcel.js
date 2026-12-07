import ExcelJS from 'exceljs';
import { parseCSV } from '@/utils/csvParser';
import { CAMPOS } from '@/utils/camposImportacao';

const FORMATOS = {
  texto: '@',
  moeda: '"R$" #,##0.00',
  data: 'dd/mm/yyyy',
  numero: '0',
};

const VAZIOS = ['', '—', '–'];

// CPF é dado pessoal (LGPD): nunca sai completo em planilha ou PDF. CNPJ é mantido.
export function mascararCpf(valor) {
  const d = String(valor || '').replace(/\D/g, '');
  if (d.length !== 11) return valor;
  return `***.${d.slice(3, 6)}.${d.slice(6, 9)}-**`;
}

// Impede que o Excel interprete o texto como fórmula.
export function protegerFormula(valor) {
  return /^[=+\-@\t\r]/.test(valor) ? `'${valor}` : valor;
}

function paraData(valor) {
  const m = String(valor).match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])) : null;
}

function valorCelula(valor, tipo) {
  if (valor == null || VAZIOS.includes(String(valor).trim())) return null;
  if (tipo === 'moeda' || tipo === 'numero') {
    const n = Number(valor);
    return Number.isFinite(n) ? n : null;
  }
  if (tipo === 'data') return paraData(valor);
  return protegerFormula(String(valor));
}

function baixar(buffer, arquivo) {
  const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = arquivo;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function adicionarAba(wb, nome, colunas, linhas) {
  const ws = wb.addWorksheet(nome, { views: [{ state: 'frozen', ySplit: 1 }] });
  ws.columns = colunas.map((c) => ({ header: c.titulo, style: { numFmt: FORMATOS[c.tipo || 'texto'] } }));
  linhas.forEach((linha) => ws.addRow(colunas.map((c) => valorCelula(c.valor(linha), c.tipo))));
  ws.getRow(1).font = { bold: true };
  ws.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE5E7EB' } };
  ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: colunas.length } };
  colunas.forEach((c, i) => {
    const maior = linhas.reduce((m, l) => Math.max(m, String(c.valor(l) ?? '').length), c.titulo.length);
    ws.getColumn(i + 1).width = Math.min(50, Math.max(10, maior + 2));
  });
  return ws;
}

// colunas: [{ titulo, valor: (linha) => any, tipo: 'texto' | 'moeda' | 'data' | 'numero' }]
export async function exportarPlanilha({ arquivo, aba, colunas, linhas }) {
  const wb = new ExcelJS.Workbook();
  adicionarAba(wb, aba, colunas, linhas);
  baixar(await wb.xlsx.writeBuffer(), arquivo);
}

const tipoPlanilha = (campo) => {
  const t = CAMPOS[campo]?.tipo;
  return t === 'moeda' || t === 'data' || t === 'numero' ? t : 'texto';
};

export async function baixarPlanilhaModelo(entidade, config) {
  const wb = new ExcelJS.Workbook();
  const colunas = config.fields.map((f) => ({ titulo: CAMPOS[f]?.titulo || f, tipo: tipoPlanilha(f), valor: (l) => l[f] }));
  const exemplo = Object.fromEntries(config.fields.map((f) => [f, CAMPOS[f]?.exemplo ?? '']));
  exemplo[config.fields[0]] = `EXEMPLO ${String(exemplo[config.fields[0]] || '').replace(/^EXEMPLO /, '')}`.trim();
  const ws = adicionarAba(wb, 'Dados', colunas, [exemplo]);
  ws.getRow(2).font = { italic: true, color: { argb: 'FF9CA3AF' } };

  const instrucoes = config.fields.map((f) => ({
    coluna: CAMPOS[f]?.titulo || f,
    obrigatorio: config.requiredFields.includes(f) ? 'Sim' : 'Não',
    formato: CAMPOS[f]?.formato || '',
  }));
  instrucoes.push({ coluna: 'Linha de exemplo', obrigatorio: '', formato: 'A linha que começa com EXEMPLO é ignorada na importação. Apague ou substitua.' });
  adicionarAba(wb, 'Instruções', [
    { titulo: 'Coluna', valor: (l) => l.coluna },
    { titulo: 'Obrigatório', valor: (l) => l.obrigatorio },
    { titulo: 'Formato', valor: (l) => l.formato },
  ], instrucoes);

  baixar(await wb.xlsx.writeBuffer(), `modelo-${entidade.toLowerCase()}.xlsx`);
}

function textoCelula(cell) {
  const v = cell.value;
  if (v == null) return '';
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === 'object') {
    if ('result' in v) return v.result == null ? '' : String(v.result);
    if (v.richText) return v.richText.map((r) => r.text).join('');
    if (v.text) return String(v.text);
  }
  return String(v);
}

async function lerXlsx(file) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(await file.arrayBuffer());
  const ws = wb.getWorksheet('Dados') || wb.worksheets.find((w) => w.name !== 'Instruções') || wb.worksheets[0];
  const headers = [];
  ws.getRow(1).eachCell({ includeEmpty: true }, (cell, col) => { headers[col - 1] = textoCelula(cell).trim(); });
  const rows = [];
  ws.eachRow((row, n) => {
    if (n === 1) return;
    const obj = { __linha: n };
    headers.forEach((h, i) => { if (h) obj[h] = textoCelula(row.getCell(i + 1)).trim(); });
    rows.push(obj);
  });
  return { headers: headers.filter(Boolean), rows };
}

async function lerCsv(file) {
  const { headers, rows } = parseCSV(await file.text());
  return { headers, rows: rows.map((r, i) => ({ ...r, __linha: i + 2 })) };
}

// Lê .xlsx ou .csv. Ignora linhas vazias e a linha de exemplo do modelo.
export async function lerPlanilha(file) {
  const nome = file.name.toLowerCase();
  if (!nome.endsWith('.xlsx') && !nome.endsWith('.csv')) throw new Error('Selecione um arquivo .xlsx ou .csv.');
  const { headers, rows } = nome.endsWith('.xlsx') ? await lerXlsx(file) : await lerCsv(file);
  const limpas = rows
    .map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, k !== '__linha' && VAZIOS.includes(String(v).trim()) ? '' : v])))
    .filter((r) => headers.some((h) => r[h]))
    .filter((r) => !String(r[headers.find((h) => r[h])] || '').toUpperCase().startsWith('EXEMPLO'));
  return { headers, rows: limpas };
}