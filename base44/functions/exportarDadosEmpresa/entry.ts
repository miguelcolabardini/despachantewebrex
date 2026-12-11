import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import {
  erroInterno,
  empresaDoUsuario,
  ehAdministradorDaEmpresa,
  ehDonoEmpresa,
} from '../../shared/seguranca.ts';

// Exporta os dados da própria empresa. O filtro usa somente empresa_id do usuário autenticado.
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Não autenticado.' }, { status: 401 });
    if (!ehAdministradorDaEmpresa(user)) {
      return Response.json(
        { error: 'Apenas o administrador da empresa pode exportar os dados.' },
        { status: 403 }
      );
    }

    const empresaId = empresaDoUsuario(user);
    if (!empresaId) return Response.json({ error: 'Empresa não identificada.' }, { status: 400 });

    const sdk = base44.asServiceRole;
    const filtro = { empresa_id: empresaId };

    const [clientes, veiculos, processos, documentos, cobrancas, orcamentos, agendamentos] =
      await Promise.all([
        sdk.entities.Cliente.filter(filtro, '-created_date', 500).catch(() => []),
        sdk.entities.Veiculo.filter(filtro, '-created_date', 500).catch(() => []),
        sdk.entities.Processo.filter(filtro, '-created_date', 500).catch(() => []),
        sdk.entities.Documento.filter(filtro, '-created_date', 500).catch(() => []),
        sdk.entities.Cobranca.filter(filtro, '-created_date', 500).catch(() => []),
        sdk.entities.Orcamento.filter(filtro, '-created_date', 500).catch(() => []),
        sdk.entities.Agendamento.filter(filtro, '-created_date', 500).catch(() => []),
      ]);

    const pacote = {
      gerado_em: new Date().toISOString(),
      empresa_id: empresaId,
      titular: { nome: user.full_name || '', email: user.email || '' },
      resumo: {
        clientes: (clientes || []).length,
        veiculos: (veiculos || []).length,
        processos: (processos || []).length,
        documentos: (documentos || []).length,
        cobrancas: (cobrancas || []).length,
        orcamentos: (orcamentos || []).length,
        agendamentos: (agendamentos || []).length,
      },
      dados: { clientes, veiculos, processos, documentos, cobrancas, orcamentos, agendamentos },
    };

    try {
      await sdk.entities.LogAuditoria.create({
        categoria: 'lgpd',
        acao: 'dados_exportados',
        descricao: 'Titular administrador exportou os dados da própria empresa',
        ator_id: user.id,
        ator_email: user.email,
        empresa_id: empresaId,
        data_hora: new Date().toISOString(),
      });
    } catch (e) {
      console.error('[exportarDadosEmpresa] auditoria', e?.message || e);
    }

    return Response.json(pacote);
  } catch (error) {
    return erroInterno('exportarDadosEmpresa', error);
  }
}