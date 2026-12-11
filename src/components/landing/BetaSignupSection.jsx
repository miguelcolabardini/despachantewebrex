import { useState } from 'react';
import { AlertTriangle, CheckCircle2, Instagram, Loader2 } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

import { OFERTA, TEXTO_PREMIUM_COM_DESCONTO } from '@/lib/planos-config';

const INSTAGRAM_PERFIL = 'despachantewebrex';
const INSTAGRAM_URL = `https://www.instagram.com/${INSTAGRAM_PERFIL}/`;

const passos = [
  {
    num: '01',
    title: 'Preencha o formulário abaixo',
    desc: 'Informe seus dados e os da sua empresa.',
  },
  {
    num: '02',
    title: 'Siga nosso Instagram',
    desc: `Acompanhe as novidades da plataforma em @${INSTAGRAM_PERFIL}. É um requisito para participar do acesso antecipado.`,
  },
  {
    num: '03',
    title: 'Receba o convite por e-mail',
    desc: `Se aprovado, você recebe um convite por e-mail e, ao aceitar, ganha ${OFERTA.trialDias} dias grátis do plano Premium, sem cartão de crédito.`,
  },
  {
    num: '04',
    title: 'Envie seu feedback',
    desc: `Durante os ${OFERTA.trialDias} dias, responda o feedback e o Premium sai por ${TEXTO_PREMIUM_COM_DESCONTO}.`,
  },
];

const onlyDigits = (v) => String(v || '').replace(/\D/g, '');

const maskTelefone = (v) => {
  const d = onlyDigits(v).slice(0, 11);
  if (d.length <= 2) return d;
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
};

const maskDocumento = (v, tipo) => {
  const d = onlyDigits(v).slice(0, tipo === 'cnpj' ? 14 : 11);
  let out = '';
  for (let i = 0; i < d.length; i++) {
    if (tipo === 'cnpj') {
      if (i === 2 || i === 5) out += '.';
      if (i === 8) out += '/';
      if (i === 12) out += '-';
    } else {
      if (i === 3 || i === 6) out += '.';
      if (i === 9) out += '-';
    }
    out += d[i];
  }
  return out;
};

const inputClass = 'h-11 rounded-none border-white/10 bg-white/5 text-white placeholder:text-slate-600 focus-visible:ring-red-600/40 focus-visible:border-red-600/50';
const labelClass = 'text-xs uppercase tracking-widest text-slate-500';

export default function BetaSignupSection() {
  const [nome, setNome] = useState('');
  const [empresa, setEmpresa] = useState('');
  const [email, setEmail] = useState('');
  const [telefone, setTelefone] = useState('');
  const [tipoDoc, setTipoDoc] = useState('cpf');
  const [documento, setDocumento] = useState('');
  const [instagram, setInstagram] = useState('');
  const [confirmou, setConfirmou] = useState(false);
  const [aceitouTermos, setAceitouTermos] = useState(false);
  const [website, setWebsite] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState('');
  const [enviado, setEnviado] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!confirmou || !aceitouTermos || enviando) return;
    setErro('');
    setEnviando(true);
    try {
      const res = await base44.functions.invoke('inscreverBeta', {
        nome_completo: nome.trim(),
        nome_empresa: empresa.trim(),
        email: email.trim(),
        telefone,
        tipo_documento: tipoDoc,
        documento,
        instagram_usuario: instagram.trim(),
        confirmou_seguir_instagram: true,
        aceitou_termos: true,
        website
      });
      if (res?.data?.success) {
        setEnviado(true);
      } else {
        setErro('Não foi possível enviar sua inscrição. Tente novamente.');
      }
    } catch (err) {
      setErro(err?.response?.data?.error || 'Não foi possível enviar sua inscrição. Tente novamente.');
    } finally {
      setEnviando(false);
    }
  };

  return (
    <section id="inscricao-beta" className="py-28 bg-[#050d1a] relative overflow-hidden">
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[400px] bg-blue-800/8 rounded-full blur-3xl" />

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6">
        <div className="text-center mb-16">
          <span className="text-red-500 font-bold text-xs uppercase tracking-[0.25em]">Acesso Antecipado</span>
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-black text-white mt-3 mb-5 leading-tight uppercase">
            Participe do acesso antecipado
          </h2>
          <p className="text-slate-400 text-base sm:text-lg max-w-2xl mx-auto leading-relaxed">
            Estamos em acesso antecipado, mediante aprovação, com análise manual de cada inscrição.
            Sem promessas vazias: veja abaixo exatamente como funciona.
          </p>
        </div>

        {/* Passos */}
        <div className="relative grid md:grid-cols-2 lg:grid-cols-4 gap-8 mb-20">
          <div className="hidden lg:block absolute top-8 left-[12.5%] right-[12.5%] h-px bg-gradient-to-r from-transparent via-red-600/30 to-transparent" />
          {passos.map((p, i) => (
            <div key={i} className="group flex flex-col items-center text-center">
              <div className="relative z-10 w-16 h-16 rounded-none bg-[#0d1b2e] border border-red-600/30 group-hover:bg-red-600 group-hover:border-red-600 flex items-center justify-center mb-6 transition-all duration-300 shadow-lg">
                <span className="text-2xl font-black text-red-500 group-hover:text-white transition-colors leading-none">{p.num}</span>
              </div>
              <h3 className="font-bold text-white mb-3 text-base leading-snug">{p.title}</h3>
              <p className="text-slate-400 text-sm leading-relaxed">{p.desc}</p>
            </div>
          ))}
        </div>

        {/* Formulário */}
        <div className="max-w-3xl mx-auto">
          <div className="bg-[#0d1b2e] border border-white/10 p-6 sm:p-10 shadow-2xl">
            {enviado ? (
              <div className="text-center py-10">
                <CheckCircle2 className="h-14 w-14 text-green-500 mx-auto mb-6" />
                <h3 className="text-xl font-black text-white uppercase tracking-wide mb-3">Inscrição recebida!</h3>
                <p className="text-slate-400 text-sm leading-relaxed max-w-md mx-auto">
                  Você vai receber um e-mail se for aprovado. Fique de olho na caixa de entrada
                  (e não esqueça de seguir <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" className="text-red-400 hover:text-red-300">@{INSTAGRAM_PERFIL}</a> no Instagram).
                </p>
              </div>
            ) : (
              <form onSubmit={handleSubmit}>
                {erro && (
                  <div className="mb-8 border border-red-600/30 bg-red-600/10 px-4 py-3 flex items-start gap-2.5 text-sm text-red-400">
                    <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
                    <span>{erro}</span>
                  </div>
                )}

                <div className="grid sm:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <Label className={labelClass}>Nome completo *</Label>
                    <Input className={inputClass} value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Seu nome" required />
                  </div>
                  <div className="space-y-2">
                    <Label className={labelClass}>Nome da empresa *</Label>
                    <Input className={inputClass} value={empresa} onChange={(e) => setEmpresa(e.target.value)} placeholder="Seu despachante" required />
                  </div>
                  <div className="space-y-2">
                    <Label className={labelClass}>E-mail *</Label>
                    <Input className={inputClass} type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="voce@empresa.com.br" required />
                  </div>
                  <div className="space-y-2">
                    <Label className={labelClass}>Telefone *</Label>
                    <Input className={inputClass} value={telefone} onChange={(e) => setTelefone(maskTelefone(e.target.value))} placeholder="(00) 00000-0000" required />
                  </div>
                  <div className="space-y-2">
                    <Label className={labelClass}>Tipo de documento *</Label>
                    <Select value={tipoDoc} onValueChange={(v) => { setTipoDoc(v); setDocumento(maskDocumento(documento, v)); }}>
                      <SelectTrigger className={`${inputClass} w-full`}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="rounded-none border-white/10 bg-[#0d1b2e] text-white">
                        <SelectItem value="cpf">CPF</SelectItem>
                        <SelectItem value="cnpj">CNPJ</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label className={labelClass}>{tipoDoc === 'cnpj' ? 'CNPJ *' : 'CPF *'}</Label>
                    <Input className={inputClass} value={documento} onChange={(e) => setDocumento(maskDocumento(e.target.value, tipoDoc))} placeholder={tipoDoc === 'cnpj' ? '00.000.000/0000-00' : '000.000.000-00'} required />
                  </div>
                  <div className="space-y-2 sm:col-span-2">
                    <Label className={labelClass}>Usuário do Instagram</Label>
                    <Input className={inputClass} value={instagram} onChange={(e) => setInstagram(e.target.value)} placeholder="@seuperfil" />
                  </div>
                </div>

                <div className="mt-8 flex items-start gap-3">
                  <Checkbox
                    id="confirmo-instagram"
                    checked={confirmou}
                    onCheckedChange={(v) => setConfirmou(v === true)}
                    className="mt-0.5 rounded-none border-white/20 data-[state=checked]:border-red-600 data-[state=checked]:bg-red-600"
                  />
                  <label htmlFor="confirmo-instagram" className="text-sm text-slate-400 leading-relaxed cursor-pointer">
                    Confirmo que sigo{' '}
                    <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" className="text-red-400 hover:text-red-300 font-semibold">
                      @{INSTAGRAM_PERFIL}
                    </a>{' '}
                    no Instagram.
                  </label>
                </div>

                <div className="mt-4 flex items-start gap-3">
                  <Checkbox
                    id="aceito-termos"
                    checked={aceitouTermos}
                    onCheckedChange={(v) => setAceitouTermos(v === true)}
                    className="mt-0.5 rounded-none border-white/20 data-[state=checked]:border-red-600 data-[state=checked]:bg-red-600"
                  />
                  <label htmlFor="aceito-termos" className="text-sm text-slate-400 leading-relaxed cursor-pointer">
                    Li e aceito os{' '}
                    <a href="/termos-de-uso" target="_blank" rel="noopener noreferrer" className="text-red-400 hover:text-red-300 font-semibold">Termos de Uso</a>
                    {' '}e a{' '}
                    <a href="/politica-de-privacidade" target="_blank" rel="noopener noreferrer" className="text-red-400 hover:text-red-300 font-semibold">Política de Privacidade</a>.
                  </label>
                </div>

                <input
                  type="text"
                  name="website"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                  tabIndex={-1}
                  autoComplete="off"
                  aria-hidden="true"
                  className="hidden"
                />

                <Button
                  type="submit"
                  disabled={!confirmou || !aceitouTermos || enviando}
                  className="mt-8 w-full h-14 rounded-none bg-red-600 hover:bg-red-700 text-white font-black text-sm uppercase tracking-widest shadow-xl shadow-red-900/30 disabled:opacity-40"
                >
                  {enviando ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" /> Enviando...
                    </>
                  ) : (
                    <>
                      <Instagram className="h-4 w-4" /> Enviar inscrição no acesso antecipado
                    </>
                  )}
                </Button>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}