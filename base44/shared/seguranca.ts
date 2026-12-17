// Utilitários de segurança compartilhados entre as funções backend.

const MSG_ERRO_GENERICA = 'Não foi possível concluir a operação. Tente novamente em instantes.';

// Registra o detalhe técnico só no log e devolve uma mensagem genérica ao usuário.
export function erroInterno(contexto, error) {
  console.error(`[${contexto}]`, error && error.stack ? error.stack : error);
  return Response.json({ error: MSG_ERRO_GENERICA }, { status: 500 });
}

// empresa_id do usuário: o próprio id (dono) ou o id do dono (funcionário).
export function empresaDoUsuario(user) {
  return (user && (user.empresa_id || user.id)) || null;
}

// Dono da empresa: usuário sem empresa_id ou com empresa_id igual ao próprio id.
export function ehDonoEmpresa(user) {
  if (!user) return false;
  return !user.empresa_id || user.empresa_id === user.id;
}

// Usuário desligado da empresa: o empresa_id guarda um valor com este prefixo,
// que não corresponde a nenhuma empresa real. Assim ele não volta a ser tratado
// como dono (o que aconteceria com empresa_id vazio, abrindo uma empresa nova)
// e o RLS não encontra nenhum registro. Convites novos reconhecem o prefixo e
// revinculam o usuário.
export const PREFIXO_DESLIGADO = 'desligado:';

// Valor único por pessoa: "desligado:<empresa>:<usuário>". Não corresponde a
// nenhuma empresa real (ids são 24 hex), então o RLS não casa com registro algum.
export function empresaIdDesligada(empresaId, usuarioId) {
  return `${PREFIXO_DESLIGADO}${empresaId}:${usuarioId}`;
}

export function estaDesligado(user) {
  return String((user && user.empresa_id) || '').startsWith(PREFIXO_DESLIGADO);
}

// Pode executar rotinas administrativas da própria empresa:
// super_admin, dono da empresa ou funcionário com perfil "administrador".
export function ehAdministradorDaEmpresa(user) {
  if (!user) return false;
  if (user.role === 'super_admin') return true;
  if (ehDonoEmpresa(user)) return true;
  return user.perfil_interno === 'administrador';
}

// Resolve o dono (com e-mail) de cada empresa_id informado, sem listar usuários de outras empresas.
// Se o id for de um funcionário (registros antigos), sobe para o dono dele.
export async function resolverDonos(sdk, empresaIds) {
  const ids = [...new Set((empresaIds || []).filter(Boolean))];
  const mapa = new Map();
  if (ids.length === 0) return mapa;
  const usuarios = await sdk.entities.User.filter({ id: { $in: ids } });
  const porId = new Map((usuarios || []).map(u => [u.id, u]));
  const donosIndiretos = [...new Set((usuarios || [])
    .filter(u => u.empresa_id && u.empresa_id !== u.id)
    .map(u => u.empresa_id))].filter(id => !porId.has(id));
  if (donosIndiretos.length > 0) {
    const extras = await sdk.entities.User.filter({ id: { $in: donosIndiretos } });
    (extras || []).forEach(u => porId.set(u.id, u));
  }
  for (const id of ids) {
    const u = porId.get(id);
    if (!u) continue;
    const dono = (u.empresa_id && u.empresa_id !== u.id) ? porId.get(u.empresa_id) : u;
    if (dono && dono.email) mapa.set(id, dono);
  }
  return mapa;
}

// IP do cliente definido pela borda (CF-Connecting-IP). O primeiro valor do
// X-Forwarded-For é enviado pelo próprio cliente e nunca é usado; como reserva,
// usa-se o último valor, que é o adicionado pela borda.
export function ipDaRequisicao(req) {
  const cf = (req.headers.get('cf-connecting-ip') || '').trim();
  if (cf) return cf;
  const partes = (req.headers.get('x-forwarded-for') || '').split(',').map((p) => p.trim()).filter(Boolean);
  return partes[partes.length - 1] || 'desconhecido';
}

export async function sha256(texto) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(texto)));
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
}

export function validarEmail(email) {
  const e = String(email || '').trim();
  return e.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);
}

export function validarCPF(valor) {
  const c = String(valor || '').replace(/\D/g, '');
  if (c.length !== 11 || /^(\d)\1{10}$/.test(c)) return false;
  for (let t = 9; t < 11; t++) {
    let soma = 0;
    for (let i = 0; i < t; i++) soma += Number(c[i]) * (t + 1 - i);
    const dig = ((soma * 10) % 11) % 10;
    if (dig !== Number(c[t])) return false;
  }
  return true;
}

export function validarCNPJ(valor) {
  const c = String(valor || '').replace(/\D/g, '');
  if (c.length !== 14 || /^(\d)\1{13}$/.test(c)) return false;
  const calc = (base) => {
    const pesos = base.length === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    const soma = base.split('').reduce((acc, n, i) => acc + Number(n) * pesos[i], 0);
    const resto = soma % 11;
    return resto < 2 ? 0 : 11 - resto;
  };
  const d1 = calc(c.slice(0, 12));
  const d2 = calc(c.slice(0, 12) + d1);
  return d1 === Number(c[12]) && d2 === Number(c[13]);
}

// Identifica o tipo real do arquivo pelos primeiros bytes.
export function tipoArquivoPorBytes(bytes) {
  if (!bytes || bytes.length < 12) return null;
  if (bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46) return { ext: 'pdf', mime: 'application/pdf' };
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4E && bytes[3] === 0x47) return { ext: 'png', mime: 'image/png' };
  if (bytes[0] === 0xFF && bytes[1] === 0xD8 && bytes[2] === 0xFF) return { ext: 'jpg', mime: 'image/jpeg' };
  if (bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
      bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50) return { ext: 'webp', mime: 'image/webp' };
  return null;
}