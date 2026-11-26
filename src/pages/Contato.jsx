import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Mail, Phone, MapPin, Send, CheckCircle } from 'lucide-react';
import LogoWebrex from '@/components/shared/LogoWebrex';
import { base44 } from '@/api/base44Client';

export default function Contato() {
  const [form, setForm] = useState({ nome: '', email: '', assunto: '', mensagem: '' });
  const [enviando, setEnviando] = useState(false);
  const [enviado, setEnviado] = useState(false);
  const [erro, setErro] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErro('');
    setEnviando(true);
    try {
      const res = await base44.functions.invoke('enviarContato', {
        nome: form.nome,
        email: form.email,
        assunto: form.assunto,
        mensagem: form.mensagem,
        website: e.target.website?.value || '',
      });
      if (!res?.data?.success) throw new Error('falha');
      setEnviado(true);
    } catch (err) {
      setErro(err?.response?.data?.error || 'Erro ao enviar. Tente novamente.');
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#030810] text-white">
      {/* Navbar mínima */}
      <nav className="border-b border-white/5 bg-[#050d1a]/95 backdrop-blur">
        <div className="max-w-7xl mx-auto px-6 flex items-center justify-between h-16">
          <Link to="/" className="flex items-center gap-2.5">
            <LogoWebrex className="h-8 w-auto" />
            <span className="font-black text-lg tracking-tight">DespachanteWebrex</span>
          </Link>
          <Link to="/">
            <Button variant="ghost" className="text-slate-400 hover:text-white text-xs">← Voltar</Button>
          </Link>
        </div>
      </nav>

      <main className="max-w-4xl mx-auto px-6 py-20">
        <h1 className="text-4xl md:text-5xl font-black tracking-tight mb-4">
          Fale <span className="bg-gradient-to-r from-red-500 to-red-400 bg-clip-text text-transparent">Conosco</span>
        </h1>
        <p className="text-slate-400 mb-12 max-w-xl">
          Tem dúvidas sobre a plataforma, sugestões ou quer saber como a DespachanteWebrex pode ajudar seu escritório? Envie uma mensagem.
        </p>

        <div className="grid md:grid-cols-5 gap-12">
          {/* Formulário */}
          <div className="md:col-span-3">
            {enviado ? (
              <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-xl p-8 text-center">
                <CheckCircle className="h-12 w-12 text-emerald-400 mx-auto mb-4" />
                <h3 className="text-xl font-bold text-white mb-2">Mensagem enviada!</h3>
                <p className="text-slate-400">Recebemos sua mensagem e retornaremos em breve.</p>
                <Button
                  variant="outline"
                  className="mt-6 border-white/15 text-white hover:bg-white/5"
                  onClick={() => { setEnviado(false); setForm({ nome: '', email: '', assunto: '', mensagem: '' }); }}
                >
                  Enviar outra mensagem
                </Button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-5">
                <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />

                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="nome" className="text-slate-300 mb-1.5 block text-sm">Nome</Label>
                    <Input
                      id="nome"
                      placeholder="Seu nome completo"
                      value={form.nome}
                      onChange={e => setForm({ ...form, nome: e.target.value })}
                      required
                      className="bg-white/5 border-white/10 text-white placeholder:text-slate-500 h-10"
                    />
                  </div>
                  <div>
                    <Label htmlFor="email" className="text-slate-300 mb-1.5 block text-sm">Email</Label>
                    <Input
                      id="email"
                      type="email"
                      placeholder="seu@email.com"
                      value={form.email}
                      onChange={e => setForm({ ...form, email: e.target.value })}
                      required
                      className="bg-white/5 border-white/10 text-white placeholder:text-slate-500 h-10"
                    />
                  </div>
                </div>
                <div>
                  <Label htmlFor="assunto" className="text-slate-300 mb-1.5 block text-sm">Assunto</Label>
                  <Input
                    id="assunto"
                    placeholder="Sobre o que quer falar?"
                    value={form.assunto}
                    onChange={e => setForm({ ...form, assunto: e.target.value })}
                    required
                    className="bg-white/5 border-white/10 text-white placeholder:text-slate-500 h-10"
                  />
                </div>
                <div>
                  <Label htmlFor="mensagem" className="text-slate-300 mb-1.5 block text-sm">Mensagem</Label>
                  <Textarea
                    id="mensagem"
                    placeholder="Escreva sua mensagem aqui..."
                    rows={5}
                    value={form.mensagem}
                    onChange={e => setForm({ ...form, mensagem: e.target.value })}
                    required
                    className="bg-white/5 border-white/10 text-white placeholder:text-slate-500 resize-none"
                  />
                </div>
                {erro && <p className="text-red-400 text-sm">{erro}</p>}
                <Button
                  type="submit"
                  disabled={enviando}
                  className="bg-red-600 hover:bg-red-700 text-white font-bold gap-2 h-11 px-8 rounded-lg"
                >
                  {enviando ? 'Enviando...' : (
                    <><Send className="h-4 w-4" /> Enviar Mensagem</>
                  )}
                </Button>
              </form>
            )}
          </div>

          {/* Info de contato */}
          <div className="md:col-span-2 space-y-6">
            <div className="bg-white/5 border border-white/10 rounded-xl p-6 space-y-5">
              <h3 className="font-bold text-white text-sm uppercase tracking-widest">Canais de Atendimento</h3>
              <div className="flex items-start gap-3">
                <Mail className="h-5 w-5 text-red-400 mt-0.5 flex-shrink-0" />
                <div>
                  <p className="text-sm font-medium text-white">Email</p>
                  <p className="text-sm text-slate-400">contato@despachantewebrex.com.br</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Phone className="h-5 w-5 text-red-400 mt-0.5 flex-shrink-0" />
                <div>
                  <p className="text-sm font-medium text-white">WhatsApp</p>
                  <p className="text-sm text-slate-400">+55 (11) 99999-0000</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <MapPin className="h-5 w-5 text-red-400 mt-0.5 flex-shrink-0" />
                <div>
                  <p className="text-sm font-medium text-white">Endereço</p>
                  <p className="text-sm text-slate-400">São Paulo, SP — Brasil</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      <footer className="border-t border-white/5 bg-[#050d1a] py-6 text-center">
        <p className="text-xs text-slate-500">© 2026 DespachanteWebrex. Todos os direitos reservados.</p>
      </footer>
    </div>
  );
}