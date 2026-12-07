import { jsPDF } from 'jspdf';
import { format } from 'date-fns';
import { base44 } from '@/api/base44Client';
import { PDF, fonte, garantirEspaco, carregarLogo, desenharCabecalho, desenharRodapes } from '@/utils/pdfOrcamentoPartes';
import { carregarEmpresa } from '@/utils/gerarOrcamentoPDF';

// Cores [texto, fundo] dos status
const CORES_STATUS = {
  'Aguardando Docs': [[161, 98, 7], [254, 249, 195]],
  'Em Andamento': [[29, 78, 216], [219, 234, 254]],
  'Aguardando Taxas': [[194, 65, 12], [255, 237, 213]],
  Finalizado: [[21, 128, 61], [220, 252, 231]],
  Pago: [[21, 128, 61], [220, 252, 231]],
  Cancelado: [[185, 28, 28], [254, 226, 226]],
  Vencido: [[185, 28, 28], [254, 226, 226]],
  Pendente: [[161, 98, 7], [254, 249, 195]],
};

function larguras(colunas) {
  const soma = colunas.reduce((a, c) => a + (c.peso || 1), 0);
  return colunas.map((c) => (PDF.CW * (c.peso || 1)) / soma);
}

function cabecalhoTabela(doc, y, colunas, ws) {
  doc.setFillColor(...PDF.AZUL);
  doc.rect(PDF.M, y, PDF.CW, 8, 'F');
  fonte(doc, 8, 'bold', [255, 255, 255]);
  let x = PDF.M;
  colunas.forEach((c, i) => {
    const tx = c.alinhar === 'right' ? x + ws[i] - 2.5 : x + 2.5;
    doc.text(c.titulo, tx, y + 5.3, { align: c.alinhar === 'right' ? 'right' : 'left' });
    x += ws[i];
  });
  return y + 8;
}

function celulaStatus(doc, texto, x, y) {
  const [cor, fundo] = CORES_STATUS[texto] || [PDF.CINZA, [241, 245, 249]];
  fonte(doc, 7.5, 'bold', cor);
  const w = doc.getTextWidth(texto) + 5;
  doc.setFillColor(...fundo);
  doc.roundedRect(x + 2, y + 1.6, w, 5, 2.5, 2.5, 'F');
  doc.text(texto, x + 4.5, y + 5.1);
}

function desenharResumo(doc, y, resumo) {
  if (!resumo?.length) return y;
  const gap = 4;
  const w = (PDF.CW - gap * (resumo.length - 1)) / resumo.length;
  resumo.forEach((r, i) => {
    const x = PDF.M + i * (w + gap);
    doc.setFillColor(241, 245, 249);
    doc.roundedRect(x, y, w, 16, 2, 2, 'F');
    fonte(doc, 7.5, 'normal', PDF.CINZA);
    doc.text(r.rotulo.toUpperCase(), x + 4, y + 6);
    fonte(doc, 12, 'bold', r.cor || [15, 23, 42]);
    doc.text(String(r.valor), x + 4, y + 12.5);
  });
  return y + 16;
}

// colunas: [{ titulo, valor: (linha) => string, peso, alinhar: 'right', status: true }]
export async function gerarPdfLista({ titulo, arquivo, colunas, linhas, resumo }) {
  const me = await base44.auth.me();
  const empresa = await carregarEmpresa(me.empresa_id || me.id);
  const logo = await carregarLogo(empresa.logo_url);
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const ws = larguras(colunas);

  let y = desenharCabecalho(doc, empresa, logo) + 10;
  fonte(doc, 16, 'bold');
  doc.text(titulo, PDF.M, y);
  fonte(doc, 8.5, 'normal', PDF.CINZA);
  doc.text(`Gerado em ${format(new Date(), "dd/MM/yyyy 'às' HH:mm")}   |   ${linhas.length} registro(s)`, PDF.W - PDF.M, y, { align: 'right' });
  y = desenharResumo(doc, y + 6, resumo) + 7;

  y = cabecalhoTabela(doc, y, colunas, ws);
  if (!linhas.length) {
    fonte(doc, 9, 'normal', PDF.CINZA);
    doc.text('Nenhum registro encontrado com os filtros atuais.', PDF.M + 2.5, y + 7);
  }
  linhas.forEach((linha, idx) => {
    fonte(doc, 8.5);
    const textos = colunas.map((c) => String(c.valor(linha) ?? ''));
    const quebras = colunas.map((c, i) => (c.status ? [textos[i]] : doc.splitTextToSize(textos[i], ws[i] - 5)));
    const altura = Math.max(...quebras.map((q) => q.length)) * 4 + 4.5;
    y = garantirEspaco(doc, y, altura, (novoY) => cabecalhoTabela(doc, novoY, colunas, ws));
    if (idx % 2 === 1) {
      doc.setFillColor(248, 250, 252);
      doc.rect(PDF.M, y, PDF.CW, altura, 'F');
    }
    let x = PDF.M;
    colunas.forEach((c, i) => {
      if (c.status && textos[i]) celulaStatus(doc, textos[i], x, y);
      else {
        fonte(doc, 8.5, i === 0 ? 'bold' : 'normal');
        const tx = c.alinhar === 'right' ? x + ws[i] - 2.5 : x + 2.5;
        doc.text(quebras[i], tx, y + 5.3, { align: c.alinhar === 'right' ? 'right' : 'left' });
      }
      x += ws[i];
    });
    doc.setDrawColor(226, 232, 240);
    doc.line(PDF.M, y + altura, PDF.W - PDF.M, y + altura);
    y += altura;
  });

  desenharRodapes(doc, `${titulo}   |   ${empresa.razao_social || empresa.nome_empresa || ''}`);
  doc.save(arquivo);
}