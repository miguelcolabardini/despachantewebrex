const CHAVE = 'webrex-tema';

export function temaAtual() {
  try {
    const salvo = localStorage.getItem(CHAVE);
    if (salvo === 'dark' || salvo === 'light') return salvo;
  } catch (_) {}
  if (typeof window !== 'undefined' && window.matchMedia) {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return 'light';
}

export function aplicarTema(tema) {
  const raiz = document.documentElement;
  raiz.classList.toggle('dark', tema === 'dark');
  raiz.style.colorScheme = tema;
}

export function salvarTema(tema) {
  try {
    localStorage.setItem(CHAVE, tema);
  } catch (_) {}
  aplicarTema(tema);
}

export function iniciarTema() {
  aplicarTema(temaAtual());
}