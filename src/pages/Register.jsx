import React from "react";
import { Link } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { UserPlus } from "lucide-react";
import AuthLayout from "@/components/AuthLayout";
import GoogleIcon from "@/components/GoogleIcon";

export default function Register() {
  const handleGoogle = () => {
    base44.auth.loginWithProvider("google", "/app");
  };

  return (
    <AuthLayout
      icon={UserPlus}
      title="Criar sua conta"
      subtitle="Cadastre-se em segundos com sua conta Google"
      footer={
        <p className="text-xs text-muted-foreground text-center">
          Já possui uma conta?{' '}
          <Link to="/login" className="text-primary font-medium hover:underline">Entrar</Link>
        </p>
      }
    >
      <Button
        variant="outline"
        className="w-full h-12 text-sm font-medium"
        onClick={handleGoogle}
      >
        <GoogleIcon className="w-5 h-5 mr-2" />
        Cadastrar com Google
      </Button>
      <p className="text-xs text-muted-foreground text-center mt-4">
        Ao continuar, você concorda em participar da fase Beta do Despacha Flow Pro.
      </p>
    </AuthLayout>
  );
}