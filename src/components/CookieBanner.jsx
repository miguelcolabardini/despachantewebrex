import { useEffect, useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Switch } from '@/components/ui/switch';
import {
  CATEGORIAS,
  EVENTO_ABRIR,
  decidido,
  lerConsentimento,
  salvarConsentimento,
} from '@/lib/consentimento';

const BOTAO =
  'inline-flex h-11 flex-1 items-center justify-center rounded-md border border-white/25 bg-white/5 px-4 text-sm font-semibold text-white transition-colors hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 focus-visible:ring-offset-2 focus-visible:ring-offset-[#050d1a]';

export default function CookieBanner() {
  const [visivel, setVisivel] = useState(false);
  const [personalizar, setPersonalizar] = useState(false);
  const [escolhas, setEscolhas] = useState({ preferencias: false, estatistica: false, marketing: false });

  useEffect(() => {
    setVisivel(!decidido());

    const abrir = () => {
      const salvo = lerConsentimento();
      setEscolhas({
        preferencias: salvo?.categorias?.preferencias === true,
        estatistica: salvo?.categorias?.estatistica === true,
        marketing: salvo?.categorias?.marketing === true,
      });
      setVisivel(true);
      setPersonalizar(true);
    };

    window.addEventListener(EVENTO_ABRIR, abrir);
    return () => window.removeEventListener(EVENTO_ABRIR, abrir);
  }, []);

  const decidir = (categorias) => {
    salvarConsentimento(categorias);
    setPersonalizar(false);
    setVisivel(false);
  };

  if (!visivel) return null;

  return (
    <>
      <section
        aria-label="Aviso de cookies"
        className="fixed inset-x-0 bottom-0 z-[60] border-t border-white/10 bg-[#050d1a] px-4 py-4 shadow-2xl sm:px-6"
      >
        <div className="mx-auto max-w-5xl">
          <p className="text-sm leading-relaxed text-slate-300">
            Usamos cookies e armazenamento local para manter você conectado e para o funcionamento da
            plataforma. Você escolhe o que aceitar.{' '}
            <a
              href="/politica-de-cookies"
              className="text-white underline underline-offset-2 hover:text-red-400"
            >
              Política de Cookies
            </a>
          </p>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <button
              type="button"
              className={BOTAO}
              onClick={() => decidir({ preferencias: true, estatistica: true, marketing: true })}
            >
              Aceitar todos
            </button>
            <button
              type="button"
              className={BOTAO}
              onClick={() => decidir({ preferencias: false, estatistica: false, marketing: false })}
            >
              Recusar não essenciais
            </button>
            <button type="button" className={BOTAO} onClick={() => setPersonalizar(true)}>
              Personalizar
            </button>
          </div>
        </div>
      </section>

      <Dialog open={personalizar} onOpenChange={setPersonalizar}>
        <DialogContent className="max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Configurações de cookies</DialogTitle>
            <DialogDescription>
              Escolha por categoria. As essenciais ficam sempre ativas para o sistema funcionar.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            {CATEGORIAS.map((categoria) => {
              const ativa = categoria.obrigatoria ? true : escolhas[categoria.id] === true;
              return (
                <div key={categoria.id} className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <label
                      htmlFor={`cookie-${categoria.id}`}
                      className="block text-sm font-medium text-foreground"
                    >
                      {categoria.nome}
                      {categoria.obrigatoria && (
                        <span className="ml-2 text-[11px] font-normal text-muted-foreground">
                          (sempre ativos)
                        </span>
                      )}
                    </label>
                    <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                      {categoria.descricao}
                    </p>
                  </div>
                  <Switch
                    id={`cookie-${categoria.id}`}
                    checked={ativa}
                    disabled={categoria.obrigatoria}
                    onCheckedChange={(valor) =>
                      setEscolhas((atual) => ({ ...atual, [categoria.id]: valor === true }))
                    }
                    aria-label={`Consentimento para ${categoria.nome}`}
                    className="mt-1 shrink-0"
                  />
                </div>
              );
            })}
          </div>

          <DialogFooter className="gap-2 sm:gap-2">
            <button
              type="button"
              onClick={() => decidir({ preferencias: false, estatistica: false, marketing: false })}
              className="inline-flex h-11 items-center justify-center rounded-md border border-input px-4 text-sm font-medium text-foreground hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Recusar não essenciais
            </button>
            <button
              type="button"
              onClick={() => decidir(escolhas)}
              className="inline-flex h-11 items-center justify-center rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Salvar preferências
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}