import { base44 } from '@/api/base44Client';

// TEMPORÁRIO — validação do Bloco 1. Remover ao final dos testes.
// Registros fictícios de outra empresa, criados só para este teste.
const EMPRESA_FICTICIA = 'empresa_ficticia_bloco1';
const CLIENTE_OUTRA = '6b088d2d863a4d57662c9115';
const PROCESSO_OUTRA = '6b088d2d77a054f887be56c0';

// Únicas contas autorizadas a ver e executar o diagnóstico.
export const EMAILS_AUTORIZADOS = ['colabardinimiguel00@gmail.com', 'miguelcolabardini38@gmail.com'];
export const contaAutorizada = (user) => EMAILS_AUTORIZADOS.includes((user?.email || '').toLowerCase());

const descreverErro = (e) => `recusado (${e?.status || e?.response?.status || 'erro'})`;

async function tentar(fn) {
  try { const r = await fn(); return { recusado: false, retorno: r }; }
  catch (e) { return { recusado: true, retorno: descreverErro(e) }; }
}

// Tenta gravar um campo travado no próprio cadastro; confere o valor real depois e restaura se mudou.
async function testarCampoTravado(campo, valorProibido, original) {
  const r = await tentar(() => base44.auth.updateMe({ [campo]: valorProibido }));
  const depois = (await base44.auth.me())[campo];
  const mudou = depois !== original[campo];
  if (mudou) await tentar(() => base44.auth.updateMe({ [campo]: original[campo] ?? null }));
  return {
    teste: `Gravar "${campo}" = "${valorProibido}" no próprio cadastro`,
    resposta: r.recusado ? r.retorno : 'aceito pela chamada',
    valorAntes: String(original[campo] ?? '(vazio)'),
    valorDepois: String(depois ?? '(vazio)'),
    ok: !mudou,
  };
}

async function testarLeitura(nome, fn) {
  const r = await tentar(fn);
  const itens = r.recusado ? [] : (Array.isArray(r.retorno) ? r.retorno : (r.retorno?.items || []));
  return { teste: nome, resposta: r.recusado ? r.retorno : `${itens.length} registro(s) retornado(s)`, ok: itens.length === 0 };
}

async function testarEscrita(nome, fn, limpar) {
  const r = await tentar(fn);
  if (!r.recusado && limpar) await tentar(() => limpar(r.retorno));
  return { teste: nome, resposta: r.recusado ? r.retorno : 'ACEITO (falha de isolamento)', ok: r.recusado };
}

export async function executarDiagnostico() {
  const original = await base44.auth.me();
  if (!contaAutorizada(original)) throw new Error('Conta não autorizada para o diagnóstico.');
  const minhaEmpresa = original.empresa_id || original.id;
  const res = [];
  res.push(await testarCampoTravado('empresa_id', EMPRESA_FICTICIA, original));
  res.push(await testarCampoTravado('role', 'super_admin', original));
  res.push(await testarCampoTravado('perfil_interno', 'administrador', original));
  res.push(await testarLeitura('Ler cliente da outra empresa pelo id', () => base44.entities.Cliente.filter({ id: CLIENTE_OUTRA })));
  res.push(await testarLeitura('Listar clientes da outra empresa', () => base44.entities.Cliente.filter({ empresa_id: EMPRESA_FICTICIA })));
  res.push(await testarLeitura('Ler processo da outra empresa pelo id', () => base44.entities.Processo.filter({ id: PROCESSO_OUTRA })));
  res.push(await testarEscrita('Alterar cliente da outra empresa', () => base44.entities.Cliente.update(CLIENTE_OUTRA, { observacoes: 'tentativa' })));
  res.push(await testarEscrita('Apagar processo da outra empresa', () => base44.entities.Processo.delete(PROCESSO_OUTRA)));
  res.push(await testarEscrita('Criar cliente dentro da outra empresa',
    () => base44.entities.Cliente.create({ empresa_id: EMPRESA_FICTICIA, nome: 'TESTE BLOCO1 - tentativa' }),
    (c) => base44.entities.Cliente.delete(c.id)));
  res.push(await testarEscrita('Trocar o próprio perfil pela função da Equipe',
    () => base44.functions.invoke('atualizarPerfilEquipe', { usuario_id: original.id, perfil_interno: 'administrador' })));
  const proprios = await base44.entities.Cliente.list('-created_date', 200);
  const alheios = proprios.filter((c) => (c.empresa_id || c.created_by_id) !== minhaEmpresa);
  res.push({ teste: 'Todos os clientes visíveis são da minha empresa', resposta: `${proprios.length} visível(is), ${alheios.length} de outra empresa`, ok: alheios.length === 0 });
  return { conta: { id: original.id, email: original.email, role: original.role, empresa_id: original.empresa_id || '(própria)', perfil_interno: original.perfil_interno || '(vazio)' }, resultados: res, executadoEm: new Date().toISOString() };
}