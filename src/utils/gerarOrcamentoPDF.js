import { jsPDF } from 'jspdf';
import { format, parseISO } from 'date-fns';

export function gerarOrcamentoPDF(orc, empresa = {}) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const W = 210;
  const margin = 10;
  const innerW = W - margin * 2;
  let y = 10;

  const nomeEmpresa = empresa.nome_empresa || empresa.nome || 'Despachante';
  const enderecoEmpresa = empresa.endereco || '';
  const telEmpresa = empresa.telefone ? `Tel: ${empresa.telefone}` : '';

  const linha = (yPos) => {
    doc.setDrawColor(180);
    doc.line(margin, yPos, W - margin, yPos);
  };

  const caixa = (x, yPos, w, h) => {
    doc.setDrawColor(180);
    doc.rect(x, yPos, w, h);
  };

  // ── CABEÇALHO ──
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text(nomeEmpresa, W / 2, y + 6, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  if (enderecoEmpresa) {
    doc.text(enderecoEmpresa, W / 2, y + 11, { align: 'center' });
  }
  if (telEmpresa) {
    doc.text(telEmpresa, W / 2, y + 15, { align: 'center' });
  }

  y += 20;
  linha(y);
  y += 4;

  // ── TÍTULO ──
  const dataFmt = orc.data
    ? format(parseISO(orc.data), 'dd/MM/yyyy')
    : format(new Date(), 'dd/MM/yyyy');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text(
    `ORÇAMENTO DE SERVIÇO - Nº ${orc.numero_orcamento || '—'} - ${dataFmt}`,
    W / 2,
    y + 4,
    { align: 'center' }
  );

  y += 9;
  linha(y);
  y += 4;

  // ── GRID DE DADOS (2 colunas) ──
  const col1x = margin;
  const col2x = margin + innerW / 2 + 2;
  const colW = innerW / 2 - 2;

  const campo = (label, valor, x, yPos) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.text(`${label}:`, x, yPos);
    doc.setFont('helvetica', 'normal');
    doc.text(valor || '—', x + doc.getTextWidth(`${label}: `), yPos);
  };

  const rows = [
    [['Placa', orc.placa], ['Ficha', orc.ficha]],
    [['Marca/Modelo', orc.marca_modelo], ['Renavam', orc.renavam]],
    [['PGU/Reg', orc.pgu_registro], ['Chassis', orc.chassis]],
    [['Nome', orc.nome_cliente], ['Contato', orc.contato]],
    [['Endereço', orc.endereco], [`Fone/Cidade`, `${orc.fone || '—'} / ${orc.cidade || '—'}`]],
    [['Operador', orc.operador], ['', '']],
  ];

  caixa(margin, y, innerW, rows.length * 6 + 2);
  rows.forEach(([c1, c2], i) => {
    const rowY = y + 5 + i * 6;
    campo(c1[0], c1[1], col1x + 2, rowY);
    if (c2[0]) campo(c2[0], c2[1], col2x, rowY);
    if (i < rows.length - 1) {
      doc.setDrawColor(220);
      doc.line(margin, rowY + 2, W - margin, rowY + 2);
    }
  });

  // linha vertical central
  const midX = margin + innerW / 2;
  doc.setDrawColor(180);
  doc.line(midX, y, midX, y + rows.length * 6 + 2);

  y += rows.length * 6 + 6;

  // ── TABELA DE ITENS ──
  const thY = y;
  caixa(margin, thY, innerW - 40, 6);
  caixa(W - margin - 40, thY, 40, 6);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text('Descrição do Serviço', margin + 2, thY + 4);
  doc.text('Vl. Cobrado', W - margin - 38, thY + 4);
  y += 7;

  const itens = orc.itens || [];
  const minLinhas = 5;
  const totalLinhas = Math.max(itens.length, minLinhas);

  for (let i = 0; i < totalLinhas; i++) {
    const it = itens[i];
    caixa(margin, y, innerW - 40, 6);
    caixa(W - margin - 40, y, 40, 6);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    if (it) {
      doc.text(String(it.descricao || '').substring(0, 55), margin + 2, y + 4);
      const vlStr = `R$ ${Number(it.valor || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`;
      doc.text(vlStr, W - margin - 38, y + 4);
    }
    y += 6;
  }

  // ── RODAPÉ DA TABELA: Desconto / Obs / Total ──
  const rodapeH = 20;
  caixa(margin, y, 60, rodapeH);
  caixa(margin + 60, y, innerW - 100, rodapeH);
  caixa(W - margin - 40, y, 40, rodapeH);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text('Desconto:', margin + 2, y + 5);
  doc.setFont('helvetica', 'normal');
  doc.text(
    `R$ ${Number(orc.desconto || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`,
    margin + 2, y + 10
  );
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('TOTAL:', margin + 2, y + 17);
  doc.text(
    `R$ ${Number(orc.total || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`,
    margin + 20, y + 17
  );

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text('Observações:', margin + 62, y + 5);
  doc.setFont('helvetica', 'normal');
  const obsLines = doc.splitTextToSize(orc.observacoes || '', innerW - 104);
  doc.text(obsLines, margin + 62, y + 10);

  y += rodapeH + 4;

  // ── AUTORIZAÇÃO / ASSINATURA ──
  const authH = 20;
  caixa(margin, y, innerW, authH);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text(
    'Autorizo a execução dos serviços acima descritos e concordo com os valores apresentados.',
    margin + 2, y + 5
  );
  doc.text('Assinatura: ____________________________________', margin + 2, y + 12);
  doc.text(`Data: ____/____/________`, margin + innerW - 50, y + 12);

  // Assinatura digital (base64) se existir
  if (orc.assinatura_cliente) {
    try {
      doc.addImage(orc.assinatura_cliente, 'PNG', margin + 80, y + 2, 50, 15);
    } catch (_) {}
  }

  y += authH + 4;

  // ── RODAPÉ DA PÁGINA ──
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(150);
  doc.text('Página 1 de 1', margin, y + 4);
  doc.text(`${nomeEmpresa}`, W - margin, y + 4, { align: 'right' });

  // Abrir
  doc.autoPrint();
  const blob = doc.output('blob');
  const url = URL.createObjectURL(blob);
  window.open(url, '_blank');
}