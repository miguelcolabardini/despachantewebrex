import React, { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Mail, Lock, Loader2, CheckCircle, XCircle, ArrowRight } from "lucide-react";
import AuthLayout from "@/components/AuthLayout";
import { useAuth } from "@/lib/AuthContext";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";

export default function AceitarConvite() {
  const { token } = useParams();
  const navigate = useNavigate();
  const { user, isLoadingAuth } = useAuth();
  const [loading, setLoading] = useState(true);
  const [valido, setValido] = useState(false);
  const [conviteInfo, setConviteInfo] = useState(null);
  const [motivo, setMotivo] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [showOtp, setShowOtp] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [customEmail, setCustomEmail] = useState("");
  const [aceitando, setAceitando] = useState(false);
  const [modoLogin, setModoLogin] = useState(false);
  const [aceitouTermos, setAceitouTermos] = useState(false);

  const aceitarConviteLogado = async () => {
    setAceitando(true);
    setError("");
    try {
      const res = await base44.functions.invoke('gerenciarConviteBeta', { action: 'aceitar_convite', token });
      if (res.data?.error) {
        setError(res.data.error);
      } else {
        window.location.href = "/app";
      }
    } catch (err) {
      setError(err?.data?.error || err?.message || "Erro ao aceitar convite.");
    } finally {
      setAceitando(false);
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    const emailLogin = conviteInfo.email || customEmail;
    if (!emailLogin) {
      setError("Informe seu e-mail");
      return;
    }
    setSubmitting(true);
    try {
      await base44.auth.loginViaEmailPassword(emailLogin, password);
      const res = await base44.functions.invoke('gerenciarConviteBeta', { action: 'aceitar_convite', token });
      if (res.data?.error) {
        setError(res.data.error);
      } else {
        window.location.href = "/app";
      }
    } catch (err) {
      setError(err?.data?.error || err?.message || "E-mail ou senha incorretos.");
    } finally {
      setSubmitting(false);
    }
  };

  useEffect(() => {
    validarToken();
  }, [token]);

  const validarToken = async () => {
    try {
      const res = await base44.functions.invoke('gerenciarConviteBeta', { action: 'validar_token', token });
      if (res.data?.valido) {
        setValido(true);
        setConviteInfo(res.data);
      } else {
        setValido(false);
        setMotivo(res.data?.motivo || 'token_invalido');
      }
    } catch {
      setValido(false);
      setMotivo('token_invalido');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (password !== confirmPassword) {
      setError("As senhas não coincidem");
      return;
    }
    if (password.length < 6) {
      setError("A senha deve ter no mínimo 6 caracteres");
      return;
    }
    const emailRegistro = conviteInfo.email || customEmail;
    if (!emailRegistro) {
      setError("Informe seu e-mail");
      return;
    }
    setSubmitting(true);
    try {
      await base44.auth.register({ email: emailRegistro, password });
      setShowOtp(true);
    } catch (err) {
      const msg = err?.data?.error || err?.message || "";
      if (/already exists|já existe/i.test(msg)) {
        // E-mail já cadastrado — troca para o formulário de login
        setError("");
        setPassword("");
        setConfirmPassword("");
        setModoLogin(true);
      } else {
        setError(msg || "Erro ao criar conta");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerify = async () => {
    setError("");
    setSubmitting(true);
    try {
      const emailRegistro = conviteInfo.email || customEmail;
      const result = await base44.auth.verifyOtp({ email: emailRegistro, otpCode });
      if (result?.access_token) {
        base44.auth.setToken(result.access_token);
      }
      // Marcar convite como aceito no backend
      try {
        await base44.functions.invoke('gerenciarConviteBeta', {
          action: 'aceitar_convite',
          token,
          aceite_termos: aceitouTermos
        });
      } catch (_e) {}
      window.location.href = "/app";
    } catch (err) {
      setError(err.message || "Código inválido");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="w-8 h-8 text-primary animate-spin" />
      </div>
    );
  }

  if (!valido) {
    const mensagens = {
      token_invalido: "Convite inválido ou não encontrado.",
      convite_cancelado: "Este convite foi cancelado.",
      convite_ja_aceito: "Este convite já foi utilizado.",
      convite_expirado: "Este convite expirou.",
    };
    return (
      <AuthLayout icon={XCircle} title="Convite inválido" subtitle={mensagens[motivo] || "Convite inválido."}>
        <Button variant="outline" className="w-full h-12" onClick={() => navigate('/login')}>
          Ir para login <ArrowRight className="w-4 h-4" />
        </Button>
      </AuthLayout>
    );
  }

  // Usuário já autenticado (ex: login Google) — conclui o aceite com o token
  if (!isLoadingAuth && user) {
    return (
      <AuthLayout
        icon={CheckCircle}
        title="Aceitar convite"
        subtitle={`Bem-vindo ao DespachanteWebrex${conviteInfo.nome_empresa ? ` — ${conviteInfo.nome_empresa}` : ''}`}
        footer={<p className="text-xs text-muted-foreground text-center">Acesso antecipado mediante aprovação</p>}
      >
        {error && <div className="mb-4 p-3 rounded-lg bg-destructive/10 text-destructive text-sm">{error}</div>}
        <div className="mb-4 p-3 rounded-lg bg-muted/50 text-sm text-muted-foreground">
          <p>Convite destinado a: <span className="font-medium text-foreground">{conviteInfo.email || 'qualquer e-mail'}</span></p>
          <p>Logado como: <span className="font-medium text-foreground">{user.email}</span></p>
        </div>
        <Button className="w-full h-12 font-medium" onClick={aceitarConviteLogado} disabled={aceitando}>
          {aceitando ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Aceitando...</> : "Aceitar convite e acessar o sistema"}
        </Button>
      </AuthLayout>
    );
  }

  if (showOtp) {
    return (
      <AuthLayout icon={Mail} title="Verifique seu e-mail" subtitle={`Enviamos um código para ${conviteInfo.email || customEmail}`}>
        {error && <div className="mb-4 p-3 rounded-lg bg-destructive/10 text-destructive text-sm">{error}</div>}
        <div className="flex justify-center mb-6">
          <InputOTP maxLength={6} value={otpCode} onChange={setOtpCode} autoFocus autoComplete="one-time-code">
            <InputOTPGroup>
              {[0, 1, 2, 3, 4, 5].map(i => <InputOTPSlot key={i} index={i} />)}
            </InputOTPGroup>
          </InputOTP>
        </div>
        <Button className="w-full h-12 font-medium" onClick={handleVerify} disabled={submitting || otpCode.length < 6}>
          {submitting ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Verificando...</> : "Verificar código"}
        </Button>
      </AuthLayout>
    );
  }

  if (modoLogin) {
    const emailLogin = conviteInfo.email || customEmail;
    return (
      <AuthLayout
        icon={Lock}
        title="Fazer login"
        subtitle="Você já tem uma conta com este e-mail — faça login para aceitar o convite."
        footer={<p className="text-xs text-muted-foreground text-center">Acesso antecipado mediante aprovação</p>}
      >
        {error && <div className="mb-4 p-3 rounded-lg bg-destructive/10 text-destructive text-sm">{error}</div>}
        <form onSubmit={handleLogin} className="space-y-4">
          <div className="space-y-2">
            <Label>E-mail</Label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input value={emailLogin} disabled className="pl-10 h-12 bg-muted/50" />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="loginPassword">Senha</Label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input id="loginPassword" type="password" autoComplete="current-password" placeholder="••••••••" value={password} onChange={e => setPassword(e.target.value)} className="pl-10 h-12" required />
            </div>
          </div>
          <Button type="submit" className="w-full h-12 font-medium" disabled={submitting}>
            {submitting ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Entrando...</> : "Entrar e aceitar convite"}
          </Button>
          <button
            type="button"
            onClick={() => { setModoLogin(false); setError(""); }}
            className="w-full text-sm text-muted-foreground hover:text-foreground underline-offset-4 hover:underline"
          >
            Voltar para criar conta
          </button>
        </form>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      icon={CheckCircle}
      title="Criar sua conta"
      subtitle={`Bem-vindo ao DespachanteWebrex${conviteInfo.nome_empresa ? ` — ${conviteInfo.nome_empresa}` : ''}`}
      footer={<p className="text-xs text-muted-foreground text-center">Acesso antecipado mediante aprovação</p>}
    >
      {error && <div className="mb-4 p-3 rounded-lg bg-destructive/10 text-destructive text-sm">{error}</div>}
      <form onSubmit={handleSubmit} className="space-y-4">
        {conviteInfo.email ? (
          <div className="space-y-2">
            <Label>E-mail</Label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input value={conviteInfo.email} disabled className="pl-10 h-12 bg-muted/50" />
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            <Label htmlFor="customEmail">Seu e-mail</Label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input id="customEmail" type="email" autoFocus placeholder="voce@email.com" value={customEmail} onChange={e => setCustomEmail(e.target.value)} className="pl-10 h-12" required />
            </div>
          </div>
        )}
        <div className="space-y-2">
          <Label htmlFor="password">Senha</Label>
          <div className="relative">
            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input id="password" type="password" autoComplete="new-password" placeholder="••••••••" value={password} onChange={e => setPassword(e.target.value)} className="pl-10 h-12" required />
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="confirm">Confirmar senha</Label>
          <div className="relative">
            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input id="confirm" type="password" autoComplete="new-password" placeholder="••••••••" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} className="pl-10 h-12" required />
          </div>
        </div>
        <div className="flex items-start gap-2.5 pt-1">
          <Checkbox
            id="aceito-termos"
            checked={aceitouTermos}
            onCheckedChange={(v) => setAceitouTermos(v === true)}
            className="mt-0.5"
          />
          <label htmlFor="aceito-termos" className="text-xs text-muted-foreground leading-relaxed cursor-pointer">
            Li e aceito os{' '}
            <a href="/termos-de-uso" target="_blank" rel="noopener noreferrer" className="text-primary font-medium hover:underline">Termos de Uso</a>
            {' '}e a{' '}
            <a href="/politica-de-privacidade" target="_blank" rel="noopener noreferrer" className="text-primary font-medium hover:underline">Política de Privacidade</a>.
          </label>
        </div>
        <Button type="submit" className="w-full h-12 font-medium" disabled={submitting || !aceitouTermos}>
          {submitting ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Criando conta...</> : "Criar conta e entrar"}
        </Button>
        <button
          type="button"
          onClick={() => { setModoLogin(true); setError(""); }}
          className="w-full text-sm text-muted-foreground hover:text-foreground underline-offset-4 hover:underline"
        >
          Já tem conta? Fazer login
        </button>
      </form>
    </AuthLayout>
  );
}