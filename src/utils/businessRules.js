/**
 * Regras de negócio puras (sem InvokeLLM) — substituem IA para prioridades e insights.
 * Consumo de créditos: ZERO.
 */

const STATUS_FINAL = ['finalizado', 'cancelado'];

function diasEntre(a, b) {
  return Math.round((new Date(b) - new Date(a)) / (1000 * 60 * 60 * 24));
}

function formatBRL(valor) {
  return `R$ ${Number(valor || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`;
}

/**
 * Calcula ranking de prioridades com base em regras de negócio.
 * Substitui gerarPrioridades (IA) — mesmo resultado, zero créditos.
 */
export function calcularPrioridades({ processos, cobrancas, documentos, clientes }) {
  const hoje = new Date();
  const hojeStr = hoje.toISOString().slice(0, 10);
  const prioridades = [];

  // 1. Processos com prazo vencido
  processos
    .filter(p => p.prazo_estimado && !STATUS_FINAL.includes(p.status) && p.prazo_estimado < hojeStr)
    .slice(0, 5)
    .forEach(p => {
      const dias = diasEntre(p.prazo_estimado, hoje);
      prioridades.push({
        prioridade: `Processo #${p.numero || (p.id || '').slice(-6).toUpperCase()} com prazo vencido há ${dias} dia(s)`,
        motivo: `Cliente: ${clientes.find(c => c.id === p.cliente_id)?.nome || '—'}`,
        urgencia: 'alta',
      });
    });

  // 2. Documentos pendentes
  const docsPendentes = documentos.filter(d => d.status === 'pendente' || !d.status).length;
  if (docsPendentes > 0) {
    prioridades.push({
      prioridade: `${docsPendentes} documento(s) pendente(s) aguardando envio`,
      motivo: 'Documentos não enviados impedem o andamento dos processos.',
      urgencia: 'media',
    });
  }

  // 3. Documentos rejeitados
  const docsRejeitados = documentos.filter(d => d.status === 'rejeitado').length;
  if (docsRejeitados > 0) {
    prioridades.push({
      prioridade: `${docsRejeitados} documento(s) rejeitado(s)`,
      motivo: 'Rejeições exigem reenvio — verifique os motivos.',
      urgencia: 'alta',
    });
  }

  // 4. Cobranças vencidas
  const cobrancasVencidas = cobrancas.filter(c => c.status === 'vencido' || (c.status === 'pendente' && (c.vencimento || '') < hojeStr));
  if (cobrancasVencidas.length > 0) {
    const total = cobrancasVencidas.reduce((a, c) => a + (c.valor || 0), 0);
    prioridades.push({
      prioridade: `${cobrancasVencidas.length} cobrança(s) vencida(s) — ${formatBRL(total)}`,
      motivo: 'Valores em atraso precisam de follow-up com o cliente.',
      urgencia: 'alta',
    });
  }

  // 5. Processos sem atualização há 7+ dias
  const seteDiasAtras = new Date(hoje.getTime() - 7 * 86400000).toISOString();
  const parados = processos.filter(p => {
    if (STATUS_FINAL.includes(p.status)) return false;
    const updated = p.updated_date || p.created_date;
    return updated < seteDiasAtras;
  });
  if (parados.length > 0) {
    prioridades.push({
      prioridade: `${parados.length} processo(s) sem atualização há mais de 7 dias`,
      motivo: 'Processos parados podem estar travados — verifique o status.',
      urgencia: 'media',
    });
  }

  // Ordenar por urgência
  const ordem = { alta: 0, media: 1, baixa: 2 };
  prioridades.sort((a, b) => ordem[a.urgencia] - ordem[b.urgencia]);

  return prioridades.slice(0, 6);
}

/**
 * Calcula insights financeiros com base em regras de negócio.
 * Substitui gerarInsightsFinanceiros (IA) — mesmo resultado, zero créditos.
 */
export function calcularInsightsFinanceiros({ cobrancas, clientes }) {
  const hoje = new Date();
  const hojeStr = hoje.toISOString().slice(0, 10);
  const inicioMes = new Date(hoje.getFullYear(), hoje.getMonth(), 1).toISOString().slice(0, 10);
  const insights = [];

  const total = cobrancas.length;
  const pagos = cobrancas.filter(c => c.status === 'pago');
  const pendentes = cobrancas.filter(c => c.status === 'pendente');
  const vencidos = cobrancas.filter(c => c.status === 'vencido' || (c.status === 'pendente' && (c.vencimento || '') < hojeStr));

  const valorPago = pagos.reduce((a, c) => a + (c.valor || 0), 0);
  const valorPendente = pendentes.reduce((a, c) => a + (c.valor || 0), 0);
  const valorVencido = vencidos.reduce((a, c) => a + (c.valor || 0), 0);

  if (valorVencido > 0) {
    insights.push({ insight: `Você possui ${formatBRL(valorVencido)} em cobranças vencidas (${vencidos.length} cobrança(s)).` });
  }
  if (valorPendente > 0) {
    insights.push({ insight: `${pendentes.length} cobrança(s) pendente(s) totalizando ${formatBRL(valorPendente)}.` });
  }

  const recebidoMes = cobrancas.filter(c => c.status === 'pago' && (c.data_pagamento || '') >= inicioMes).reduce((a, c) => a + (c.valor || 0), 0);
  if (recebidoMes > 0) {
    insights.push({ insight: `Recebido este mês: ${formatBRL(recebidoMes)} em ${pagos.length} pagamento(s).` });
  }

  // Inadimplência
  const inadimplentesIds = [...new Set(vencidos.map(c => c.cliente_id).filter(Boolean))];
  if (inadimplentesIds.length > 0) {
    const taxa = total > 0 ? Math.round((inadimplentesIds.length / (clientes?.length || 1)) * 100) : 0;
    insights.push({ insight: `${inadimplentesIds.length} cliente(s) inadimplente(s) — ${taxa}% da base.` });
  }

  // Ticket médio
  if (total > 0 && valorPago > 0) {
    const ticket = valorPago / pagos.length;
    insights.push({ insight: `Ticket médio de pagamentos: ${formatBRL(ticket)}.` });
  }

  if (insights.length === 0) {
    insights.push({ insight: 'Tudo em dia! Nenhuma cobrança pendente ou vencida no momento. ✅' });
  }

  return insights;
}

/**
 * Calcula insights executivos com base em regras de negócio.
 * Substitui gerarInsightsExecutivos (IA) — mesmo resultado, zero créditos.
 */
export function calcularInsightsExecutivos({ processos, cobrancas, notificacoes, documentos, assinaturas }) {
  const hoje = new Date();
  const hojeStr = hoje.toISOString().slice(0, 10);
  const inicioMes = new Date(hoje.getFullYear(), hoje.getMonth(), 1).toISOString().slice(0, 10);
  const seteDiasAtras = new Date(hoje.getTime() - 7 * 86400000).toISOString();
  const insights = [];

  const aguardandoDocs = processos.filter(p => p.status === 'aguardando_docs').length;
  if (aguardandoDocs > 0) insights.push(`${aguardandoDocs} processo(s) aguardando documentos.`);

  const emAndamento = processos.filter(p => p.status === 'em_andamento').length;
  if (emAndamento > 0) insights.push(`${emAndamento} processo(s) em andamento.`);

  const aguardandoTaxas = processos.filter(p => p.status === 'aguardando_taxas').length;
  if (aguardandoTaxas > 0) insights.push(`${aguardandoTaxas} processo(s) aguardando taxas.`);

  const parados = processos.filter(p => {
    if (STATUS_FINAL.includes(p.status)) return false;
    const updated = p.updated_date || p.created_date;
    return updated < seteDiasAtras;
  }).length;
  if (parados > 0) insights.push(`${parados} processo(s) sem atualização há mais de 7 dias.`);

  const vencidos = cobrancas.filter(c => c.status === 'vencido' || (c.status === 'pendente' && (c.vencimento || '') < hojeStr)).length;
  if (vencidos > 0) insights.push(`${vencidos} cobrança(s) vencida(s).`);

  const finalizadosMes = processos.filter(p => p.status === 'finalizado' && (p.updated_date || p.created_date) >= inicioMes).length;
  if (finalizadosMes > 0) insights.push(`${finalizadosMes} processo(s) finalizado(s) este mês. ✅`);

  const docsPendentes = documentos.filter(d => d.status === 'pendente' || !d.status).length;
  if (docsPendentes > 0) insights.push(`${docsPendentes} documento(s) pendente(s).`);

  const assinaturasPendentes = assinaturas.filter(a => a.status === 'pendente' || a.status === 'visualizado').length;
  if (assinaturasPendentes > 0) insights.push(`${assinaturasPendentes} assinatura(s) pendente(s).`);

  const notifPendentes = notificacoes.filter(n => n.status_envio === 'pendente').length;
  if (notifPendentes > 0) insights.push(`${notifPendentes} notificação(ões) WhatsApp pendente(s).`);

  if (insights.length === 0) insights.push('Tudo em ordem! Nenhum alerta pendente no momento. 🎉');

  return insights.map(texto => ({ insight: texto }));
}