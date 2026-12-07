import { PDF, fonte, garantirEspaco } from '@/utils/pdfOrcamentoPartes';
import { quantidadeItem, subtotalItem, subtotalItens, formatarBRL } from '@/utils/orcamentoCalculo';

const COL = { qtd: 16, unit: 32, sub: 32 };
const larguraDescricao = () => PDF.CW - COL.qtd - COL.unit - COL.sub;

function cabecalhoTabela(doc, y) {
  const { M, W } = PDF;
  doc.setFillColor(...PDF.AZUL);
  doc.rect(M, y, PDF.CW, 8, 'F');
  fonte(doc, 8.5, 'bold', [255, 255, 255]);
  doc.text('Descrição do serviço', M + 3, y + 5.3);
  doc.text('Qtd', M + larguraDescricao() + COL.qtd / 2, y + 5.3, { align: 'center' });
  doc.text('Valor unitário', W - M - COL.sub - 3, y + 5.3, { align: 'right' });
  doc.text('Subtotal', W - M - 3, y + 5.3, { align: 'right' });
  return y + 8;
}

export function desenharTabela(doc, y, itens) {
  const { M, W } = PDF;
  y = cabecalhoTabela(doc, garantirEspaco(doc, y, 20));
  if (!itens.length) {
    fonte(doc, 9, 'normal', PDF.CINZA);
    doc.text('Nenhum item informado.', M + 3, y + 6);
    return y + 10;
  }
  itens.forEach((it, i) => {
    fonte(doc, 9);
    const linhas = doc.splitTextToSize(String(it.descricao || ''), larguraDescricao() - 6);
    const altura = linhas.length * 4.2 + 4;
    y = garantirEspaco(doc, y, altura, (novoY) => cabecalhoTabela(doc, novoY));
    if (i % 2 === 1) {
      doc.setFillColor(248, 250, 252);
      doc.rect(M, y, PDF.CW, altura, 'F');
    }
    fonte(doc, 9);
    doc.text(linhas, M + 3, y + 5);
    doc.text(String(quantidadeItem(it)), M + larguraDescricao() + COL.qtd / 2, y + 5, { align: 'center' });
    doc.text(formatarBRL(it.valor), W - M - COL.sub - 3, y + 5, { align: 'right' });
    doc.text(formatarBRL(subtotalItem(it)), W - M - 3, y + 5, { align: 'right' });
    doc.setDrawColor(226, 232, 240);
    doc.line(M, y + altura, W - M, y + altura);
    y += altura;
  });
  return y;
}

export function desenharTotais(doc, y, itens, desconto, total) {
  const { W, M } = PDF;
  const x = W - M - 75;
  y = garantirEspaco(doc, y + 4, 28);
  const linha = (rotulo, valor) => {
    y += 5.5;
    fonte(doc, 9, 'normal', PDF.CINZA);
    doc.text(rotulo, x + 3, y);
    fonte(doc, 9);
    doc.text(valor, W - M - 3, y, { align: 'right' });
  };
  linha('Subtotal', formatarBRL(subtotalItens(itens)));
  if (Number(desconto) > 0) linha('Desconto', `- ${formatarBRL(desconto)}`);
  y += 4;
  doc.setFillColor(...PDF.AZUL);
  doc.roundedRect(x, y, 75, 11, 1.5, 1.5, 'F');
  fonte(doc, 11, 'bold', [255, 255, 255]);
  doc.text('TOTAL', x + 4, y + 7.3);
  doc.text(formatarBRL(total), W - M - 4, y + 7.3, { align: 'right' });
  return y + 11;
}

export function desenharAssinatura(doc, y, assinatura) {
  const { M, W } = PDF;
  y = garantirEspaco(doc, y + 10, 38);
  fonte(doc, 8.5, 'normal', [51, 65, 85]);
  doc.text('Autorizo a execução dos serviços descritos e concordo com os valores apresentados.', M, y);
  if (assinatura) {
    try { doc.addImage(assinatura, 'PNG', M + 5, y + 4, 60, 15); } catch { /* assinatura inválida: segue sem imagem */ }
  }
  doc.setDrawColor(148, 163, 184);
  doc.line(M, y + 21, M + 85, y + 21);
  doc.line(W - M - 55, y + 21, W - M, y + 21);
  fonte(doc, 8, 'normal', PDF.CINZA);
  doc.text('Assinatura do cliente', M, y + 25);
  doc.text('Data', W - M - 55, y + 25);
  return y + 25;
}