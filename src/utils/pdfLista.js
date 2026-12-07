import { jsPDF } from 'jspdf';
import { format } from 'date-fns';
import { base44 } from '@/api/base44Client';
import { fonte, carregarLogo } from '@/utils/pdfOrcamentoPartes';
import { carregarEmpresa } from '@/utils/gerarOrcamentoPDF';
import {
  L, cabecalhoRelatorio, cabecalhoContinuacao, faixaIndicadores, cabecalhoTabela,
  celulaStatus, linhaSeparadora, linhaTotal, rodapes,
} from '@/utils/pdfListaPartes';

const ALTURA_LINHA_TEXTO = 3.6;
const PADDING_VERTICAL = 4;

function larguras(colunas) {
  const soma = colunas.reduce((a, c) => a + (c.peso || 1), 0);
  return colunas.map((c) => (L.CW * (c.peso || 1)) / soma);
}

// colunas: [{ titulo, valor(linha), peso, alinhar: 'right', status: true, destaque: true, somar(linha), formatar(n) }]
export async function gerarPdfLista({ titulo, arquivo, colunas, linhas, resumo }) {
  const me = await base44.auth.me();
  const empresa = await carregarEmpresa(me.empresa_id || me.id);
  const logo = await carregarLogo(empresa.logo_url);
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const ws = larguras(colunas);
  const emissao = `Emitido em ${format(new Date(), "dd/MM/yyyy 'às' HH:mm")}  ·  ${linhas.length} registro(s)`;

  let y = cabecalhoRelatorio(doc, empresa, logo, titulo, emissao);
  y = faixaIndicadores(doc, y, resumo) + 6;
  y = cabecalhoTabela(doc, y, colunas, ws);

  const novaPagina = () => {
    doc.addPage();
    return cabecalhoTabela(doc, cabecalhoContinuacao(doc, titulo) + 3, colunas, ws);
  };

  if (!linhas.length) {
    fonte(doc, 8.5, 'normal', L.CINZA);
    doc.text('Nenhum registro encontrado com os filtros aplicados.', L.M + 2, y + 6);
    y += 9;
  }

  linhas.forEach((item) => {
    const textos = colunas.map((c) => String(c.valor(item) ?? ''));
    fonte(doc, 8, 'normal');
    const quebras = colunas.map((c, i) => (c.status ? [textos[i]] : doc.splitTextToSize(textos[i], ws[i] - 5)));
    const altura = Math.max(...quebras.map((q) => q.length)) * ALTURA_LINHA_TEXTO + PADDING_VERTICAL;
    if (y + altura > L.LIMITE_Y) y = novaPagina();

    let x = L.M;
    colunas.forEach((c, i) => {
      if (c.status) {
        if (textos[i]) celulaStatus(doc, textos[i], x, y);
      } else {
        const dir = c.alinhar === 'right';
        fonte(doc, 8, c.destaque ? 'bold' : 'normal', c.destaque ? L.NAVY : L.TEXTO);
        doc.text(quebras[i], dir ? x + ws[i] - 2.5 : x + 2.5, y + 4.9, { align: dir ? 'right' : 'left', lineHeightFactor: 1.25 });
      }
      x += ws[i];
    });
    y += altura;
    linhaSeparadora(doc, y);
  });

  if (linhas.length && colunas.some((c) => c.somar)) {
    if (y + 8 > L.LIMITE_Y) y = novaPagina();
    linhaTotal(doc, y, colunas, ws, linhas);
  }

  rodapes(doc, `${empresa.razao_social || empresa.nome_empresa || ''}  ·  ${titulo}`);
  doc.save(arquivo);
}