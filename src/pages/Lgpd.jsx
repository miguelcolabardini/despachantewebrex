import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, Loader2 } from 'lucide-react';
import InfoPageLayout from '@/components/landing/InfoPageLayout';
import FornecedorRodape from '@/components/legal/FornecedorRodape';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { EMPRESA, CONTATO_PRIVACIDADE } from '@/lib/empresa-legal';

const H2 = 'text-lg font-bold text-white pt-6';
const LINK = 'text-white underline underline-offset-2 hover:text-red-400';

const TIPOS = [
  { valor: 'acesso', rotulo: 'Acesso aos meus dados' },
  { valor: 'correcao', rotulo: 'Correção de dados' },
  { valor: 'exclusao', rotulo: 'Exclusão de dados' },
  { valor: 'portabilidade', rotulo: 'Portabilidade dos dados' },
  { valor: 'compartilhamento', rotulo: 'Informação sobre compartilhamento' },
  { valor: 'revogacao', rotulo: 'Revogação do consentimento' },
  { valor: 'outro', rotulo: 'Outro assunto' },
];

const inputClass =
  'mt-1 h-11 rounded-none border-white/10 bg-white/5 text-white placeholder:text-slate-600 focus-visible:ring-red-600/40 focus-visible:border-red-600/50';
const labelClass = 'text-xs uppercase tracking-widest text-slate-500';

export default function Lgpd() {
  const [form, setForm] = useState({ nome: '', email: '', tipo: 'acesso', descricao: '', website: '' });
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState('');
  const [protocolo, setProtocolo] = useState('');

  const enviar = async (e) => {
    e.preventDefault();
    if (enviando) return;
    setErro('');
    setEnviando(true);
    try {
      const res = await base44.functions.invoke('pedidoLGPD', form);
      const dados = res?.data || {};
      if (dados.success && dados.protocolo) {
        setProtocolo(dados.protocolo);
      } else {
        setErro(dados.error || 'Não foi possível registrar seu pedido. Tente novamente.');
      }
    } catch (err) {
      setErro(err?.response?.data?.error || 'Não foi possível registrar seu pedido. Tente novamente.');
    } finally {
      setEnviando(false);
    }
  };

  return (
    <InfoPageLayout title="Seus direitos" highlight="LGPD">
      <p>
        A Lei Geral de Proteção de Dados (Lei nº 13.709/2018) garante a você o controle sobre os seus
        dados pessoais. Esta página explica seus direitos e permite registrar um pedido diretamente.
      </p>

      <h2 className={H2}>Seus direitos</h2>
      <ul className="list-disc pl-6 space-y-1">
        <li>confirmação da existência de tratamento e acesso aos dados;</li>
        <li>correção de dados incompletos, inexatos ou desatualizados;</li>
        <li>anonimização, bloqueio ou eliminação de dados desnecessários ou excessivos;</li>
        <li>portabilidade dos dados a outro fornecedor;</li>
        <li>eliminação dos dados tratados com base no consentimento;</li>
        <li>informação sobre com quem compartilhamos seus dados;</li>
        <li>revogação do consentimento a qualquer momento.</li>
      </ul>
      <p>
        O prazo de resposta é de até 15 dias. O detalhamento do tratamento está na{' '}
        <Link to="/politica-de-privacidade" className={LINK}>
          Política de Privacidade
        </Link>
        .
      </p>

      <h2 className={H2}>Registrar um pedido</h2>

      {protocolo ? (
        <div className="border border-green-600/30 bg-green-600/10 px-5 py-6">
          <CheckCircle2 className="h-8 w-8 text-green-500" />
          <h3 className="mt-3 text-base font-bold text-white">Pedido registrado</h3>
          <p className="mt-2 text-sm text-slate-300">
            Protocolo <span className="font-mono text-white">{protocolo}</span>. Enviamos a confirmação
            para o seu e-mail. A resposta chega em até 15 dias.
          </p>
          <button
            type="button"
            onClick={() => {
              setProtocolo('');
              setForm({ nome: '', email: '', tipo: 'acesso', descricao: '', website: '' });
            }}
            className="mt-4 inline-flex h-11 items-center rounded-md border border-white/25 px-4 text-sm font-semibold text-white hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
          >
            Registrar outro pedido
          </button>
        </div>
      ) : (
        <form onSubmit={enviar} className="space-y-5">
          {erro && (
            <div className="flex items-start gap-2.5 border border-red-600/30 bg-red-600/10 px-4 py-3 text-sm text-red-400">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{erro}</span>
            </div>
          )}

          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <Label htmlFor="lgpd-nome" className={labelClass}>
                Seu nome *
              </Label>
              <Input
                id="lgpd-nome"
                className={inputClass}
                value={form.nome}
                onChange={(e) => setForm({ ...form, nome: e.target.value })}
                placeholder="Nome completo"
                maxLength={120}
                required
              />
            </div>
            <div>
              <Label htmlFor="lgpd-email" className={labelClass}>
                Seu e-mail *
              </Label>
              <Input
                id="lgpd-email"
                type="email"
                className={inputClass}
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="voce@email.com"
                required
              />
            </div>
          </div>

          <div>
            <Label htmlFor="lgpd-tipo" className={labelClass}>
              Tipo de pedido *
            </Label>
            <select
              id="lgpd-tipo"
              value={form.tipo}
              onChange={(e) => setForm({ ...form, tipo: e.target.value })}
              className="mt-1 h-11 w-full rounded-none border border-white/10 bg-white/5 px-3 text-sm text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600/40"
            >
              {TIPOS.map((t) => (
                <option key={t.valor} value={t.valor} className="bg-[#0d1b2e] text-white">
                  {t.rotulo}
                </option>
              ))}
            </select>
          </div>

          <div>
            <Label htmlFor="lgpd-descricao" className={labelClass}>
              Descrição do pedido *
            </Label>
            <Textarea
              id="lgpd-descricao"
              rows={5}
              className="mt-1 rounded-none border-white/10 bg-white/5 text-white placeholder:text-slate-600 focus-visible:ring-red-600/40"
              value={form.descricao}
              onChange={(e) => setForm({ ...form, descricao: e.target.value })}
              placeholder="Explique o que você precisa, com o máximo de detalhe possível."
              maxLength={2000}
              required
            />
            <p className="mt-1 text-xs text-slate-500">
              Entre 10 e 2000 caracteres. {form.descricao.length} usados.
            </p>
          </div>

          <input
            type="text"
            name="website"
            value={form.website}
            onChange={(e) => setForm({ ...form, website: e.target.value })}
            tabIndex={-1}
            autoComplete="off"
            aria-hidden="true"
            className="hidden"
          />

          <Button
            type="submit"
            disabled={enviando}
            className="h-12 w-full rounded-none bg-red-600 font-black uppercase tracking-widest text-white hover:bg-red-700 disabled:opacity-40"
          >
            {enviando ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Enviando...
              </>
            ) : (
              'Enviar pedido'
            )}
          </Button>
        </form>
      )}

      <h2 className={H2}>Falar direto com o encarregado</h2>
      <p>
        Se preferir, escreva para <span className="text-white">{CONTATO_PRIVACIDADE}</span>. O
        controlador dos dados é {EMPRESA.razao_social}, CNPJ {EMPRESA.cnpj}.
      </p>

      <FornecedorRodape />
    </InfoPageLayout>
  );
}