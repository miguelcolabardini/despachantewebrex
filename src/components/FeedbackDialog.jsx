import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { base44 } from '@/api/base44Client';
import { OFERTA, TEXTO_PREMIUM_COM_DESCONTO } from '@/lib/planos-config';

const PERGUNTAS = [
  ['mais_gostou', 'O que você mais gostou?'],
  ['o_que_faltou', 'O que faltou?'],
  ['o_que_mudaria', 'O que você mudaria?'],
];

export default function FeedbackDialog({ open, onOpenChange, onEnviado }) {
  const [form, setForm] = useState({
    nota: 0, mensagem: '', mais_gostou: '', o_que_faltou: '', o_que_mudaria: '',
    autoriza_publicacao: false, nome_exibicao: '', cargo_exibicao: '',
  });
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState('');
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const min = OFERTA.feedbackMinCaracteres;

  const enviar = async (e) => {
    e.preventDefault();
    setErro('');
    setEnviando(true);
    try {
      await base44.functions.invoke('enviarFeedbackBeta', form);
      onEnviado();
    } catch (err) {
      setErro(err?.response?.data?.error || 'Não foi possível enviar o feedback.');
    } finally {
      setEnviando(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Feedback do acesso antecipado</DialogTitle>
          <DialogDescription>
            Com o feedback completo, o Premium sai por {TEXTO_PREMIUM_COM_DESCONTO}.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={enviar} className="space-y-4">
          <div>
            <Label>Nota de 1 a 5</Label>
            <div className="flex gap-2 mt-2">
              {[1, 2, 3, 4, 5].map((n) => (
                <Button key={n} type="button" size="sm" variant={form.nota === n ? 'default' : 'outline'} onClick={() => set('nota', n)}>{n}</Button>
              ))}
            </div>
          </div>
          <div>
            <Label>Conte como foi sua experiência</Label>
            <Textarea className="mt-1" rows={4} value={form.mensagem} onChange={(e) => set('mensagem', e.target.value)} />
            <p className="text-xs text-muted-foreground mt-1">{form.mensagem.trim().length}/{min} caracteres no mínimo</p>
          </div>
          {PERGUNTAS.map(([k, label]) => (
            <div key={k}>
              <Label>{label}</Label>
              <Input className="mt-1" value={form[k]} onChange={(e) => set(k, e.target.value)} />
            </div>
          ))}
          <div className="border-t border-border pt-4">
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                className="mt-0.5 h-4 w-4 accent-primary"
                checked={form.autoriza_publicacao}
                onChange={(e) => set('autoriza_publicacao', e.target.checked)}
              />
              <span className="text-sm text-foreground">
                Você autoriza exibir seu depoimento no site? <span className="text-muted-foreground">(opcional)</span>
              </span>
            </label>
            {form.autoriza_publicacao && (
              <div className="mt-3 grid sm:grid-cols-2 gap-3">
                <div>
                  <Label>Nome a exibir</Label>
                  <Input className="mt-1" value={form.nome_exibicao} onChange={(e) => set('nome_exibicao', e.target.value)} placeholder="Ex.: Maria Silva" />
                </div>
                <div>
                  <Label>Cargo ou empresa</Label>
                  <Input className="mt-1" value={form.cargo_exibicao} onChange={(e) => set('cargo_exibicao', e.target.value)} placeholder="Ex.: Despachante, Silva Despachos" />
                </div>
              </div>
            )}
          </div>
          {erro && <p className="text-sm text-destructive">{erro}</p>}
          <Button
            type="submit"
            className="w-full"
            disabled={enviando || !form.nota || form.mensagem.trim().length < min || (form.autoriza_publicacao && !form.nome_exibicao.trim())}
          >
            {enviando ? 'Enviando...' : 'Enviar feedback e liberar o desconto'}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}