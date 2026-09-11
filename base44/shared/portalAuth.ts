// Autenticação de cliente no portal público via token + CPF (mesmo padrão do portalConsulta)
export async function resolverClientePortal(sdk, portalToken, cpf) {
  if (!portalToken) {
    return { error: 'Código de acesso é obrigatório.', status: 400 };
  }
  if (!cpf) {
    return { error: 'CPF é obrigatório para validar o acesso.', status: 400 };
  }

  const token = String(portalToken).trim();

  let cliente = null;
  const clientes = await sdk.entities.Cliente.filter({ portal_token: token });
  if (clientes && clientes.length > 0) {
    cliente = clientes[0];
  }

  if (!cliente) {
    const processos = await sdk.entities.Processo.filter({ portal_token: token });
    if (processos && processos.length > 0 && processos[0].cliente_id) {
      cliente = await sdk.entities.Cliente.get(processos[0].cliente_id).catch(() => null);
    }
  }

  if (!cliente) {
    return { error: 'Código de acesso não encontrado. Verifique o código informado.', status: 404 };
  }

  const cpfLimpo = String(cpf).replace(/\D/g, '');
  const clienteCpfLimpo = (cliente.cpf_cnpj || '').replace(/\D/g, '');
  if (!clienteCpfLimpo || cpfLimpo !== clienteCpfLimpo) {
    return { error: 'CPF não confere com o titular do cadastro.', status: 403 };
  }

  return { cliente };
}