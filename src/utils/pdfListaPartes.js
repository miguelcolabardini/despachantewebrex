// Blocos de desenho dos relatórios em lista (jsPDF, mm, A4 retrato).
import { fonte } from '@/utils/pdfOrcamentoPartes';

export const L = {
  W: 210, H: 297, M: 14, CW: 182, LIMITE_Y: 278,
  NAVY: [15, 32, 68], TEXTO: [30, 41, 59], CINZA: [100, 116, 139],
  LINHA: [218, 226, 236], LINHA_MEDIA: [203, 213, 225],
  AZUL: [29, 78, 216], AZUL_CLARO: [239, 245, 255], BRANCO: [255, 255, 255],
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

  linha(doc, M + 15, L.AZUL, 0.5);
  return M + 15;
}

export function cabecalhoContinuacao(doc, titulo) {
  fonte(doc, 8, 'bold', L.NAVY);
  doc.text(titulo, L.M, L.M + 3);
  fonte(doc, 7.5, 'normal', L.CINZA);
  doc.text('continuação', L.W - L.M, L.M + 3, { align: 'right' });
  linha(doc, L.M + 6, L.AZUL, 0.5);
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
  doc.setFillColor(...L.NAVY);
  doc.rect(L.M, y, L.CW, 8, 'F');
  fonte(doc, 7, 'bold', L.BRANCO);
  let x = L.M;
  colunas.forEach((c, i) => {
    const dir = c.alinhar === 'right';
    doc.text(c.titulo.toUpperCase(), dir ? x + ws[i] - 2.5 : x + 2.5, y + 5.2, { align: dir ? 'right' : 'left', charSpace: 0.3 });
    x += ws[i];
  });
  return y + 8;
}

// Status sempre em texto neutro, mesma cor e estilo para qualquer situação.
export function celulaStatus(doc, texto, x, y) {
  fonte(doc, 8, 'normal', L.TEXTO);
  doc.text(texto, x + 2.5, y + 4.9);
}

export function linhaSeparadora(doc, y) {
  linha(doc, y, L.LINHA, 0.1);
}

export function linhaTotal(doc, y, colunas, ws, linhas) {
  doc.setFillColor(...L.AZUL_CLARO);
  doc.setDrawColor(...L.LINHA_MEDIA);
  doc.setLineWidth(0.15);
  doc.rect(L.M, y, L.CW, 9, 'FD');
  let x = L.M;
  colunas.forEach((c, i) => {
    if (i === 0) { fonte(doc, 8.5, 'bold', L.NAVY); doc.text('Total', x + 2.5, y + 5.9); }
    if (c.somar) {
      fonte(doc, 9, 'bold', L.NAVY);
      doc.text(c.formatar(linhas.reduce((a, l) => a + (c.somar(l) || 0), 0)), x + ws[i] - 2.5, y + 5.9, { align: 'right' });
    }
    x += ws[i];
  });
  return y + 9;
}

// Acabamento institucional: faixa azul-marinho e cunha em azul na base da página.
function acabamento(doc) {
  const { W, H } = L;
  doc.setFillColor(...L.AZUL);
  doc.triangle(W - 78, H, W, H, W, H - 9, 'F');
  doc.setFillColor(...L.NAVY);
  doc.rect(0, H - 3, W, 3, 'F');
  doc.triangle(W - 48, H - 3, W, H - 3, W, H - 7, 'F');
}

export function rodapes(doc, texto) {
  const total = doc.getNumberOfPages();
  for (let i = 1; i <= total; i++) {
    doc.setPage(i);
    doc.setDrawColor(...L.LINHA);
    doc.setLineWidth(0.15);
    doc.line(L.M, L.H - 15, L.W - L.M, L.H - 15);
    fonte(doc, 7, 'normal', L.CINZA);
    doc.text(texto, L.M, L.H - 11);
    doc.text(`Página ${i} de ${total}`, L.W - L.M, L.H - 11, { align: 'right' });
    acabamento(doc);
  }
}