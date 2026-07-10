import React from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Lock, ArrowRight } from "lucide-react";
import AuthLayout from "@/components/AuthLayout";

export default function Register() {
  return (
    <AuthLayout
      icon={Lock}
      title="Cadastro restrito"
      subtitle="Acesso apenas por convite durante a fase Beta"
      footer={
        <p className="text-xs text-muted-foreground text-center">
          Já possui uma conta?{" "}
          <Link to="/login" className="text-primary font-medium hover:underline">
            Entrar
          </Link>
        </p>
      }
    >
      <div className="text-center py-4">
        <p className="text-sm text-muted-foreground leading-relaxed mb-6">
          O cadastro público está indisponível durante a fase Beta.
          Para participar, você precisa receber um convite oficial da equipe Despacha Flow Pro.
        </p>
        <p className="text-sm text-muted-foreground leading-relaxed mb-8">
          Se você recebeu um convite, acesse o link enviado para seu e-mail.
          Caso contrário, entre em contato para solicitar acesso.
        </p>
        <div className="flex flex-col gap-3">
          <Button className="w-full h-12 font-medium" onClick={() => window.location.href = '/login'}>
            Ir para login <ArrowRight className="w-4 h-4" />
          </Button>
          <Button variant="outline" className="w-full h-12" onClick={() => window.location.href = '/contato'}>
            Solicitar acesso
          </Button>
        </div>
      </div>
    </AuthLayout>
  );
}