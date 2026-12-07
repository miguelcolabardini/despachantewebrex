import { jsPDF } from 'jspdf';
import { format, parseISO, addDays } from 'date-fns';
import { base44 } from '@/api/base44Client';
import { PDF, fonte, carregarLogo, desenharCabecalho, desenharBlocos, desenharTextoLongo, desenharRodapes } from '@/utils/pdfOrcamentoPartes';
import { desenharTabela, desenharTotais, desenharAssinatura } from '@/utils/pdfOrcamentoTabela';
import { totalOrcamento } from '@/utils/orcamentoCalculo';

export async function carregarEmpresa(empresaId) {
  const lista = empresaId
    ? await base44.entities.ConfiguracaoEmpresa.filter({ empresa_id: empresaId })
    : await base44.entities.ConfiguracaoEmpresa.list();
  return lista[0] || {};
}

const preenchidos = (pares) => pares.filter(([, v]) => v);

// nomeAlternativo: usado no cabeçalho quando a empresa ainda não cadastrou seus dados
export async function gerarOrcamentoPDF(orc, nomeAlternativo) {
  const empresa = await carregarEmpresa(orc.empresa_id);
  if (!empresa.nome_empresa && !empresa.razao_social && nomeAlternativo) empresa.nome_empresa = nomeAlternativo;
  const logo = await carregarLogo(empresa.logo_url);

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const { M, W } = PDF;
  const itens = orc.itens || [];
  const emissao = orc.data ? parseISO(orc.data) : new Date();
  const validade = addDays(emissao, Number(orc.validade_dias) > 0 ? Number(orc.validade_dias) : 15);
  const numero = orc.numero_orcamento || '';

  let y = desenharCabecalho(doc, empresa, logo) + 10;
  fonte(doc, 17, 'bold');
  doc.text(`Orçamento nº ${numero}`, M, y);
  fonte(doc, 9, 'normal', PDF.CINZA);
  doc.text(`Emissão: ${format(emissao, 'dd/MM/yyyy')}`, W - M, y - 4, { align: 'right' });
  fonte(doc, 9, 'bold', PDF.AZUL);
  doc.text(`Válido até: ${format(validade, 'dd/MM/yyyy')}`, W - M, y + 1, { align: 'right' });
  const extras = [orc.ficha && `Ficha ${orc.ficha}`, orc.operador && `Atendido por ${orc.operador}`].filter(Boolean).join('   |   ');
  if (extras) {
    fonte(doc, 8.5, 'normal', PDF.CINZA);
    doc.text(extras, M, y + 6);
    y += 4;
  }

  y = desenharBlocos(doc, y + 8,
    preenchidos([['Nome', orc.nome_cliente], ['Contato', orc.contato], ['Telefone', orc.fone], ['Endereço', orc.endereco], ['Cidade', orc.cidade]]),
    preenchidos([['Placa', orc.placa], ['Marca/Modelo', orc.marca_modelo], ['RENAVAM', orc.renavam], ['Chassi', orc.chassis], ['PGU/Registro', orc.pgu_registro]]));

  y = desenharTabela(doc, y + 8, itens);
  y = desenharTotais(doc, y, itens, orc.desconto, totalOrcamento(itens, orc.desconto));
  y = desenharTextoLongo(doc, y + 4, 'Condições de pagamento', orc.condicoes_pagamento);
  y = desenharTextoLongo(doc, y + 2, 'Observações', orc.observacoes);
  desenharAssinatura(doc, y, orc.assinatura_cliente);
  desenharRodapes(doc, `Orçamento nº ${numero}   |   ${empresa.razao_social || empresa.nome_empresa || ''}`);

  const nomeArquivo = `orcamento-${numero}.pdf`;
  const aba = window.open(URL.createObjectURL(doc.output('blob')), '_blank');
  if (!aba) doc.save(nomeArquivo);
}