// Blocos de desenho do PDF de orçamento (jsPDF, unidades em mm, A4).
export const PDF = { W: 210, H: 297, M: 15, CW: 180, LIMITE_Y: 275, AZUL: [30, 58, 138], CINZA: [100, 116, 139] };

export async function carregarLogo(url) {
  if (!url) return null;
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const blob = await res.blob();
    const src = URL.createObjectURL(blob);
    const img = await new Promise((ok, falha) => { const i = new Image(); i.onload = () => ok(i); i.onerror = falha; i.src = src; });
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth || 300;
    canvas.height = img.naturalHeight || 150;
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
    URL.revokeObjectURL(src);
    return { data: canvas.toDataURL('image/png'), w: canvas.width, h: canvas.height };
  } catch {
    // Logo é opcional: se o endereço não puder ser lido, o PDF sai sem ele.
    return null;
  }
}

export function fonte(doc, tamanho, estilo = 'normal', cor = [15, 23, 42]) {
  doc.setFont('helvetica', estilo);
  doc.setFontSize(tamanho);
  doc.setTextColor(...cor);
}

// Garante espaço vertical; se não houver, abre nova página.
export function garantirEspaco(doc, y, altura, aoQuebrar) {
  if (y + altura <= PDF.LIMITE_Y) return y;
  doc.addPage();
  return aoQuebrar ? aoQuebrar(PDF.M) : PDF.M;
}

export function desenharCabecalho(doc, empresa, logo) {
  const { M, W } = PDF;
  let xTexto = M;
  let alturaLogo = 0;
  if (logo) {
    const escala = Math.min(32 / logo.w, 18 / logo.h);
    const w = logo.w * escala;
    alturaLogo = logo.h * escala;
    doc.addImage(logo.data, 'PNG', M, M, w, alturaLogo);
    xTexto = M + w + 5;
  }
  let y = M + 4;
  fonte(doc, 12, 'bold');
  doc.text(empresa.razao_social || empresa.nome_empresa || 'Despachante', xTexto, y);
  fonte(doc, 8.5, 'normal', PDF.CINZA);
  const contatos = [empresa.telefone, empresa.email, empresa.site_url].filter(Boolean).join('   |   ');
  [empresa.cnpj && `CNPJ ${empresa.cnpj}`, empresa.endereco, contatos].filter(Boolean).forEach((linha) => {
    y += 4.4;
    doc.text(doc.splitTextToSize(linha, W - M - xTexto)[0], xTexto, y);
  });
  y = Math.max(y + 4, M + alturaLogo + 3);
  doc.setDrawColor(...PDF.AZUL);
  doc.setLineWidth(0.6);
  doc.line(M, y, W - M, y);
  doc.setLineWidth(0.2);
  return y;
}

function alturaCampos(doc, campos, largura) {
  fonte(doc, 9);
  return campos.reduce((h, [, v]) => h + doc.splitTextToSize(String(v), largura - 30).length * 4.2 + 1.5, 0);
}

function desenharCampos(doc, titulo, campos, x, y, largura, altura) {
  doc.setFillColor(241, 245, 249);
  doc.roundedRect(x, y, largura, altura, 2, 2, 'F');
  fonte(doc, 8, 'bold', PDF.AZUL);
  doc.text(titulo.toUpperCase(), x + 4, y + 6);
  let yy = y + 12;
  campos.forEach(([rotulo, valor]) => {
    fonte(doc, 7.5, 'normal', PDF.CINZA);
    doc.text(rotulo, x + 4, yy);
    fonte(doc, 9);
    const linhas = doc.splitTextToSize(String(valor), largura - 30);
    doc.text(linhas, x + 26, yy);
    yy += linhas.length * 4.2 + 1.5;
  });
}

export function desenharBlocos(doc, y, cliente, veiculo) {
  const { M, CW } = PDF;
  const largura = (CW - 6) / 2;
  const semDados = [['', 'Não informado']];
  const c = cliente.length ? cliente : semDados;
  const v = veiculo.length ? veiculo : semDados;
  const altura = Math.max(alturaCampos(doc, c, largura), alturaCampos(doc, v, largura)) + 13;
  y = garantirEspaco(doc, y, altura);
  desenharCampos(doc, 'Cliente', c, M, y, largura, altura);
  desenharCampos(doc, 'Veículo', v, M + largura + 6, y, largura, altura);
  return y + altura;
}

export function desenharTextoLongo(doc, y, titulo, texto) {
  if (!texto) return y;
  y = garantirEspaco(doc, y + 6, 12);
  fonte(doc, 9, 'bold');
  doc.text(titulo, PDF.M, y);
  fonte(doc, 9, 'normal', [51, 65, 85]);
  doc.splitTextToSize(texto, PDF.CW).forEach((linha) => {
    y = garantirEspaco(doc, y + 4.4, 4.4);
    doc.text(linha, PDF.M, y);
  });
  return y;
}

export function desenharRodapes(doc, texto) {
  const total = doc.getNumberOfPages();
  for (let i = 1; i <= total; i++) {
    doc.setPage(i);
    doc.setDrawColor(226, 232, 240);
    doc.line(PDF.M, PDF.H - 14, PDF.W - PDF.M, PDF.H - 14);
    fonte(doc, 7.5, 'normal', PDF.CINZA);
    doc.text(texto, PDF.M, PDF.H - 9);
    doc.text(`Página ${i} de ${total}`, PDF.W - PDF.M, PDF.H - 9, { align: 'right' });
  }
}