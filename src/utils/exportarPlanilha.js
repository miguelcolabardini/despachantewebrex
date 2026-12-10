import ExcelJS from 'exceljs';

/** Gera e baixa um arquivo .xlsx com uma ou mais abas. */
export async function baixarPlanilha(nomeArquivo, abas) {
  const livro = new ExcelJS.Workbook();

  abas.forEach((aba) => {
    const planilha = livro.addWorksheet(aba.nome);
    planilha.columns = aba.colunas.map((c) => ({ header: c.header, key: c.key, width: c.width || 24 }));
    planilha.addRows(aba.linhas);
    planilha.getRow(1).font = { bold: true };
    planilha.getRow(1).alignment = { vertical: 'middle' };
  });

  const buffer = await livro.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${nomeArquivo}.xlsx`;
  link.click();
  URL.revokeObjectURL(url);
}