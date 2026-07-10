import React, { useState, useEffect } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { UserPlus, Mail, Lock, Loader2, CheckCircle, Ticket, ArrowRight } from "lucide-react";
import AuthLayout from "@/components/AuthLayout";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";

export default function Register() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [step, setStep] = useState('token'); // 'token' | 'form' | 'otp'
  const [token, setToken] = useState(searchParams.get('token') || '');
  const [conviteInfo, setConviteInfo] = useState(null);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Se veio token na URL, valida automaticamente
  useEffect(() => {
    const urlToken = searchParams.get('token');
    if (urlToken) {
      validarToken(urlToken);
    }
  }, []);

  const validarToken = async (tokenToValidate) => {
    setError('');
    setLoading(true);
    try {
      const res = await base44.functions.invoke('gerenciarConviteBeta', {
        action: 'validar_token',
        token: tokenToValidate || token,
      });
      if (res.data?.valido) {
        setConviteInfo(res.data);
        setStep('form');
      } else {
        const mensagens = {
          token_invalido: 'Convite inválido ou não encontrado.',
          convite_cancelado: 'Este convite foi cancelado.',
          convite_ja_aceito: 'Este convite já foi utilizado.',
          convite_expirado: 'Este convite expirou.',
        };
        setError(mensagens[res.data?.motivo] || 'Convite inválido.');
      }
    } catch {
      setError('Erro ao validar convite. Verifique o token e tente novamente.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setError('');
    if (password !== confirmPassword) {
      setError('As senhas não coincidem');
      return;
    }
    if (password.length < 6) {
      setError('A senha deve ter no mínimo 6 caracteres');
      return;
    }
    setLoading(true);
    try {
      await base44.auth.register({ email: conviteInfo.email, password });
      setStep('otp');
    } catch (err) {
      setError(err.message || 'Erro ao criar conta');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    setError('');
    setLoading(true);
    try {
      const result = await base44.auth.verifyOtp({ email: conviteInfo.email, otpCode });
      if (result?.access_token) {
        base44.auth.setToken(result.access_token);
      }
      window.location.href = '/app';
    } catch (err) {
      setError(err.message || 'Código inválido');
    } finally {
      setLoading(false);
    }
  };

  // ── STEP: OTP ──
  if (step === 'otp') {
    return (
      <AuthLayout
        icon={Mail}
        title="Verifique seu e-mail"
        subtitle={`Enviamos um código para ${conviteInfo?.email}`}
        footer={
          <p className="text-xs text-muted-foreground text-center">
            Já possui uma conta?{' '}
            <Link to="/login" className="text-primary font-medium hover:underline">Entrar</Link>
          </p>
        }
      >
        {error && <div className="mb-4 p-3 rounded-lg bg-destructive/10 text-destructive text-sm">{error}</div>}
        <div className="flex justify-center mb-6">
          <InputOTP maxLength={6} value={otpCode} onChange={setOtpCode} autoFocus autoComplete="one-time-code">
            <InputOTPGroup>
              {[0, 1, 2, 3, 4, 5].map(i => <InputOTPSlot key={i} index={i} />)}
            </InputOTPGroup>
          </InputOTP>
        </div>
        <Button className="w-full h-12 font-medium" onClick={handleVerifyOtp} disabled={loading || otpCode.length < 6}>
          {loading ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Verificando...</> : 'Verificar código'}
        </Button>
      </AuthLayout>
    );
  }

  // ── STEP: Form (token validado) ──
  if (step === 'form') {
    return (
      <AuthLayout
        icon={CheckCircle}
        title="Criar sua conta"
        subtitle={`Bem-vindo${conviteInfo?.nome_empresa ? ` — ${conviteInfo.nome_empresa}` : ''}`}
        footer={
          <p className="text-xs text-muted-foreground text-center">
            Já possui uma conta?{' '}
            <Link to="/login" className="text-primary font-medium hover:underline">Entrar</Link>
          </p>
        }
      >
        {error && <div className="mb-4 p-3 rounded-lg bg-destructive/10 text-destructive text-sm">{error}</div>}
        <form onSubmit={handleRegister} className="space-y-4">
          <div className="space-y-2">
            <Label>E-mail</Label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input value={conviteInfo?.email || ''} disabled className="pl-10 h-12 bg-muted/50" />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="password">Senha</Label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                id="password"
                type="password"
                autoComplete="new-password"
                placeholder="••••••••"
                value={password}
                onChange={e => setPassword(e.target.value)}
                className="pl-10 h-12"
                required
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="confirm">Confirmar senha</Label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                id="confirm"
                type="password"
                autoComplete="new-password"
                placeholder="••••••••"
                value={confirmPassword}
                onChange={e => setConfirmPassword(e.target.value)}
                className="pl-10 h-12"
                required
              />
            </div>
          </div>
          <Button type="submit" className="w-full h-12 font-medium" disabled={loading}>
            {loading ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Criando conta...</> : 'Criar conta e entrar'}
          </Button>
        </form>
      </AuthLayout>
    );
  }

  // ── STEP: Token input ──
  return (
    <AuthLayout
      icon={UserPlus}
      title="Criar sua conta"
      subtitle="Insira o código do convite recebido por e-mail"
      footer={
        <p className="text-xs text-muted-foreground text-center">
          Já possui uma conta?{' '}
          <Link to="/login" className="text-primary font-medium hover:underline">Entrar</Link>
        </p>
      }
    >
      {error && <div className="mb-4 p-3 rounded-lg bg-destructive/10 text-destructive text-sm">{error}</div>}
      <form
        onSubmit={(e) => { e.preventDefault(); validarToken(); }}
        className="space-y-4"
      >
        <div className="space-y-2">
          <Label htmlFor="token">Código do convite</Label>
          <div className="relative">
            <Ticket className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              id="token"
              placeholder="Cole aqui o código do seu convite"
              value={token}
              onChange={e => setToken(e.target.value)}
              className="pl-10 h-12"
              autoFocus
              required
            />
          </div>
        </div>
        <Button type="submit" className="w-full h-12 font-medium" disabled={loading || !token.trim()}>
          {loading ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Validando...</> : <>Validar convite <ArrowRight className="w-4 h-4" /></>}
        </Button>
      </form>
      <p className="text-xs text-muted-foreground text-center mt-4">
        Não tem um convite? Entre em contato para participar da fase Beta.
      </p>
    </AuthLayout>
  );
}