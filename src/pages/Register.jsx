import React, { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { UserPlus, KeyRound, ArrowRight, Loader2 } from "lucide-react";
import AuthLayout from "@/components/AuthLayout";
import GoogleIcon from "@/components/GoogleIcon";

export default function Register() {
  const navigate = useNavigate();
  const [codigo, setCodigo] = useState("");
  const [loading, setLoading] = useState(false);
  const [aceitouTermos, setAceitouTermos] = useState(false);

  const handleGoogle = () => {
    base44.auth.loginWithProvider("google", "/app");
  };

  const handleCodigo = async (e) => {
    e.preventDefault();
    if (!codigo.trim()) return;
    setLoading(true);
    try {
      const res = await base44.functions.invoke('gerenciarConviteBeta', { action: 'validar_token', token: codigo.trim().toUpperCase() });
      if (res.data?.valido) {
        navigate(`/convite/${codigo.trim().toUpperCase()}`);
      } else {
        navigate(`/convite/${codigo.trim().toUpperCase()}`);
      }
    } catch {
      navigate(`/convite/${codigo.trim().toUpperCase()}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      icon={UserPlus}
      title="Criar sua conta"
      subtitle="Use seu código de acesso antecipado para se cadastrar"
      footer={
        <p className="text-xs text-muted-foreground text-center">
          Já possui uma conta?{' '}
          <Link to="/login" className="text-primary font-medium hover:underline">Entrar</Link>
        </p>
      }
    >
      <form onSubmit={handleCodigo} className="space-y-4 mb-4">
        <div className="space-y-2">
          <Label htmlFor="codigo">Código de acesso</Label>
          <div className="relative">
            <KeyRound className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              id="codigo"
              autoFocus
              placeholder="DF-XXXXXX"
              value={codigo}
              onChange={(e) => setCodigo(e.target.value.toUpperCase())}
              className="pl-10 h-12 font-mono tracking-wider"
              required
            />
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
        <Button type="submit" className="w-full h-12 font-medium" disabled={loading || codigo.length < 4 || !aceitouTermos}>
          {loading ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Validando...</> : <>Continuar <ArrowRight className="w-4 h-4 ml-2" /></>}
        </Button>
      </form>

      <div className="relative my-6">
        <div className="absolute inset-0 flex items-center">
          <div className="w-full border-t border-border" />
        </div>
        <div className="relative flex justify-center text-xs uppercase">
          <span className="bg-card px-3 text-muted-foreground">ou</span>
        </div>
      </div>

      <Button
        variant="outline"
        className="w-full h-12 text-sm font-medium"
        onClick={handleGoogle}
        disabled={!aceitouTermos}
      >
        <GoogleIcon className="w-5 h-5 mr-2" />
        Cadastrar com Google
      </Button>
      <p className="text-xs text-muted-foreground text-center mt-4">
        Ao continuar, você concorda em participar do acesso antecipado do DespachanteWebrex.
      </p>
    </AuthLayout>
  );
}