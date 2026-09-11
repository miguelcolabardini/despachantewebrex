import { Button } from '@/components/ui/button';
import { Mail, Zap, Sparkles, Crown, Check, Lock } from 'lucide-react';

const PLANOS = [
  {
    nome: 'Start',
    preco: 'R$ 79',
    icon: Zap,
    desc: 'Para despachantes iniciantes',
    features: ['Até 30 processos ativos', '1 usuário', 'Portal do cliente', 'Financeiro básico'],
  },
  {
    nome: 'Pro',
    preco: 'R$ 149',
    icon: Sparkles,
    desc: 'Para despachantes em crescimento',
    features: ['Até 100 processos ativos', '5 usuários', 'Assinatura eletrônica', 'IA para mensagens e resumos'],
  },
  {
    nome: 'Premium',
    preco: 'R$ 399',
    icon: Crown,
    desc: 'Para escritórios profissionais',
    features: ['Processos e usuários ilimitados', '2.000 créditos IA/mês', 'Automações e integrações', 'Relatórios executivos'],
  },
];

export default function TrialExpiredScreen() {
  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col items-center justify-center px-6 py-12">
      <div className="max-w-5xl w-full">
        <div className="text-center mb-10">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-destructive/10 flex items-center justify-center mb-4">
            <Lock className="h-7 w-7 text-destructive" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold font-heading">Seu período de teste grátis terminou</h1>
          <p className="text-muted-foreground text-sm mt-2 max-w-xl mx-auto">
            Escolha um dos planos abaixo para continuar usando a plataforma. Seus dados continuam guardados e seguros.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-4 mb-8">
          {PLANOS.map(p => {
            const Icon = p.icon;
            return (
              <div key={p.nome} className="rounded-xl border border-border bg-card p-6">
                <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center mb-4">
                  <Icon className="h-5 w-5 text-primary" />
                </div>
                <h2 className="font-bold text-lg">{p.nome}</h2>
                <p className="text-xs text-muted-foreground mb-4">{p.desc}</p>
                <div className="flex items-baseline gap-1 mb-5">
                  <span className="text-3xl font-black">{p.preco}</span>
                  <span className="text-xs text-muted-foreground">/mês</span>
                </div>
                <ul className="space-y-2.5">
                  {p.features.map(f => (
                    <li key={f} className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Check className="h-4 w-4 text-success flex-shrink-0" />
                      {f}
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>

        <div className="rounded-xl border border-warning/30 bg-warning/10 p-4 sm:p-5 text-center max-w-2xl mx-auto">
          <p className="text-sm">
            Pagamentos ainda não estão disponíveis nesta fase — em breve você poderá assinar direto por aqui. Qualquer dúvida, fale com a gente.
          </p>
          <Button asChild className="mt-4">
            <a href="mailto:contato@despachantewebrex.com.br?subject=Assinatura%20ap%C3%B3s%20trial">
              <Mail className="h-4 w-4 mr-2" /> Falar com a gente
            </a>
          </Button>
        </div>
      </div>
    </div>
  );
}