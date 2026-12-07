import { CAMPOS, tituloCampo } from '@/utils/camposImportacao';

const digitos = (v) => String(v || '').replace(/\D/g, '');
const ehNotacaoCientifica = (v) => /^\d+([.,]\d+)?e[+-]?\d+$/i.test(String(v).trim());

export function cpfValido(cpf) {
  if (cpf.length !== 11 || /^(\d)\1+$/.test(cpf)) return false;
  for (const t of [9, 10]) {
    let soma = 0;
    for (let i = 0; i < t; i++) soma += Number(cpf[i]) * (t + 1 - i);
    if (((soma * 10) % 11) % 10 !== Number(cpf[t])) return false;
  }
  return true;
}

export function cnpjValido(cnpj) {
  if (cnpj.length !== 14 || /^(\d)\1+$/.test(cnpj)) return false;
  const calc = (n) => {
    let soma = 0;
    let peso = n - 7;
    for (let i = 0; i < n; i++) {
      soma += Number(cnpj[i]) * peso--;
      if (peso < 2) peso = 9;
    }
    const r = soma % 11;
    return r < 2 ? 0 : 11 - r;
  };
  return calc(12) === Number(cnpj[12]) && calc(13) === Number(cnpj[13]);
}

function normalizarDocumento(v) {
  let d = digitos(v);
  // Restaura zeros à esquerda perdidos quando a planilha tratou o campo como número
  if (d.length >= 8 && d.length < 11) d = d.padStart(11, '0');
  else if (d.length >= 12 && d.length < 14) d = d.padStart(14, '0');
  if (d.length === 11) {
    if (!cpfValido(d)) return { erro: 'CPF inválido (dígitos verificadores não conferem)' };
    return { valor: d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4'), chave: d };
  }
  if (d.length === 14) {
    if (!cnpjValido(d)) return { erro: 'CNPJ inválido (dígitos verificadores não conferem)' };
    return { valor: d.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, '$1.$2.$3/$4-$5'), chave: d };
  }
  return { erro: 'CPF/CNPJ com quantidade de dígitos inválida' };
}

export function normalizarPlaca(v) {
  const p = String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (/^[A-Z]{3}\d{4}$/.test(p)) return { valor: `${p.slice(0, 3)}-${p.slice(3)}`, chave: p };
  if (/^[A-Z]{3}\d[A-Z]\d{2}$/.test(p)) return { valor: p, chave: p };
  return { erro: 'Placa fora do padrão (ABC-1234 ou ABC1D23)' };
}

function normalizarData(v) {
  const s = String(v).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return { valor: s.slice(0, 10) };
  const m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (m) return { valor: `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` };
  return { erro: 'Data inválida (use dd/mm/aaaa)' };
}

const NORMALIZADORES = {
  documento: normalizarDocumento,
  placa: normalizarPlaca,
  data: normalizarData,
  email: (v) => (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(v).trim()) ? { valor: String(v).trim().toLowerCase() } : { erro: 'E-mail inválido' }),
  telefone: (v) => {
    const d = digitos(v);
    return d.length >= 10 && d.length <= 13 ? { valor: String(v).trim() } : { erro: 'Telefone inválido (informe DDD e número)' };
  },
  renavam: (v) => {
    const d = digitos(v);
    return d.length >= 9 && d.length <= 11 ? { valor: d.padStart(11, '0') } : { erro: 'RENAVAM inválido (9 a 11 dígitos)' };
  },
  chassi: (v) => ({ valor: String(v).toUpperCase().replace(/\s/g, '') }),
};

const CAMPOS_NUMERICOS_TEXTO = ['documento', 'telefone', 'renavam'];

// Valida e normaliza uma linha já mapeada. Retorna { dados, erros, chave }.
export function validarLinha(dados, config) {
  const erros = [];
  const saida = { ...dados };
  let chave = null;
  Object.entries(dados).forEach(([campo, valor]) => {
    const tipo = CAMPOS[campo]?.tipo;
    if (valor === '' || valor == null) { delete saida[campo]; return; }
    if (CAMPOS_NUMERICOS_TEXTO.includes(tipo) && ehNotacaoCientifica(valor)) {
      erros.push({ campo, valor, problema: 'Número em notação científica: o Excel perdeu dígitos. Formate a coluna como Texto e digite de novo.' });
      delete saida[campo];
      return;
    }
    const norm = NORMALIZADORES[tipo];
    if (!norm) return;
    const r = norm(valor);
    if (r.erro) { erros.push({ campo, valor, problema: r.erro }); delete saida[campo]; return; }
    saida[campo] = r.valor;
    if (campo === config.chaveDuplicado) chave = r.chave || r.valor;
  });
  config.requiredFields.forEach((f) => {
    if (saida[f] === undefined && !erros.some((e) => e.campo === f)) erros.push({ campo: f, valor: '', problema: 'Campo obrigatório vazio' });
  });
  return { dados: saida, erros, chave };
}

export const chaveExistente = (campo, valor) =>
  campo === 'placa' ? String(valor || '').toUpperCase().replace(/[^A-Z0-9]/g, '') : digitos(valor);

export const descreverErro = (e) => `${tituloCampo(e.campo)}: ${e.problema}`;