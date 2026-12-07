// Blocos de desenho dos relatórios em lista (jsPDF, mm, A4 retrato).
import { fonte } from '@/utils/pdfOrcamentoPartes';

export const L = {
  W: 210, H: 297, M: 14, CW: 182, LIMITE_Y: 279,
  NAVY: [15, 32, 68], TEXTO: [30, 41, 59], CINZA: [100, 116, 139],
  LINHA: [226, 232, 240], LINHA_MEDIA: [203, 213, 225],
};

// Cor do ponto indicador de cada status (tons sóbrios).
const COR_STATUS = {
  'Aguardando Docs': [202, 138, 4], 'Aguardando Taxas': [234, 88, 12], Pendente: [202, 138, 4],
  'Em Andamento': [37, 99, 235], Finalizado: [22, 163, 74], Pago: [22, 163, 74],
  Cancelado: [148, 163, 184], Vencido: [220, 38, 38],
};

function linha(doc, y, cor, espessura = 0.15) {
  doc.setDrawColor(...cor);
  doc.setLineWidth(espessura);
  doc.line(L.M, y, L.W - L.M, y);
}

export function cabecalhoRelatorio(doc, empresa, logo, titulo, emissao) {
  const { M, W } = L;
  let x = M;
  if (logo) {
    const k = Math.min(24 / logo.w, 12 / logo.h);
    doc.addImage(logo.data, 'PNG', M, M, logo.w * k, logo.h * k);
    x = M + logo.w * k + 4;
  }
  fonte(doc, 10.5, 'bold', L.NAVY);
  doc.text(empresa.razao_social || empresa.nome_empresa || 'Despachante', x, M + 4.5);
  fonte(doc, 7.5, 'normal', L.CINZA);
  const contato = [empresa.cnpj && `CNPJ ${empresa.cnpj}`, empresa.telefone, empresa.email].filter(Boolean).join('  ·  ');
  if (contato) doc.text(doc.splitTextToSize(contato, 95)[0], x, M + 9);

  fonte(doc, 14, 'bold', L.TEXTO);
  doc.text(titulo, W - M, M + 5, { align: 'right' });
  fonte(doc, 7.5, 'normal', L.CINZA);
  doc.text(emissao, W - M, M + 9.5, { align: 'right' });

  linha(doc, M + 15, L.LINHA_MEDIA, 0.2);
  return M + 15;
}

export function cabecalhoContinuacao(doc, titulo) {
  fonte(doc, 8, 'bold', L.NAVY);
  doc.text(titulo, L.M, L.M + 3);
  fonte(doc, 7.5, 'normal', L.CINZA);
  doc.text('continuação', L.W - L.M, L.M + 3, { align: 'right' });
  linha(doc, L.M + 6, L.LINHA_MEDIA, 0.2);
  return L.M + 6;
}

// Faixa única de indicadores, separados por divisórias finas.
export function faixaIndicadores(doc, y, itens) {
  if (!itens?.length) return y;
  const w = L.CW / itens.length;
  itens.forEach((it, i) => {
    const x = L.M + i * w;
    if (i > 0) { doc.setDrawColor(...L.LINHA); doc.setLineWidth(0.15); doc.line(x, y + 2.5, x, y + 12.5); }
    const px = i === 0 ? x : x + 5;
    fonte(doc, 6.8, 'bold', L.CINZA);
    doc.text(it.rotulo.toUpperCase(), px, y + 5.5, { charSpace: 0.3 });
    fonte(doc, 12, 'bold', L.TEXTO);
    doc.text(String(it.valor), px, y + 11.5);
  });
  linha(doc, y + 15, L.LINHA_MEDIA, 0.2);
  return y + 15;
}

export function cabecalhoTabela(doc, y, colunas, ws) {
  fonte(doc, 7, 'bold', L.CINZA);
  let x = L.M;
  colunas.forEach((c, i) => {
    const dir = c.alinhar === 'right';
    doc.text(c.titulo.toUpperCase(), dir ? x + ws[i] - 2 : x + 2, y + 5, { align: dir ? 'right' : 'left', charSpace: 0.3 });
    x += ws[i];
  });
  linha(doc, y + 7.5, L.NAVY, 0.35);
  return y + 7.5;
}

export function celulaStatus(doc, texto, x, y) {
  doc.setFillColor(...(COR_STATUS[texto] || L.CINZA));
  doc.circle(x + 3, y + 3.9, 0.9, 'F');
  fonte(doc, 8, 'normal', L.TEXTO);
  doc.text(texto, x + 5.5, y + 4.9);
}

export function linhaSeparadora(doc, y) {
  linha(doc, y, L.LINHA, 0.1);
}

export function linhaTotal(doc, y, colunas, ws, linhas) {
  linha(doc, y, L.NAVY, 0.35);
  let x = L.M;
  colunas.forEach((c, i) => {
    if (i === 0) { fonte(doc, 8, 'bold', L.TEXTO); doc.text('Total', x + 2, y + 5.5); }
    if (c.somar) {
      fonte(doc, 8.5, 'bold', L.TEXTO);
      doc.text(c.formatar(linhas.reduce((a, l) => a + (c.somar(l) || 0), 0)), x + ws[i] - 2, y + 5.5, { align: 'right' });
    }
    x += ws[i];
  });
  return y + 8;
}

export function rodapes(doc, texto) {
  const total = doc.getNumberOfPages();
  for (let i = 1; i <= total; i++) {
    doc.setPage(i);
    doc.setDrawColor(...L.LINHA);
    doc.setLineWidth(0.15);
    doc.line(L.M, L.H - 12, L.W - L.M, L.H - 12);
    fonte(doc, 7, 'normal', L.CINZA);
    doc.text(texto, L.M, L.H - 8);
    doc.text(`Página ${i} de ${total}`, L.W - L.M, L.H - 8, { align: 'right' });
  }
}