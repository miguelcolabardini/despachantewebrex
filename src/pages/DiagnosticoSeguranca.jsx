import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { CheckCircle2, XCircle, Loader2 } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { executarDiagnostico, contaAutorizada } from '@/utils/diagnosticoSeguranca';

// TEMPORÁRIO — validação do Bloco 1. Remover ao final dos testes.
export default function DiagnosticoSeguranca() {
  const [dados, setDados] = useState(null);
  const [rodando, setRodando] = useState(false);
  const [autorizado, setAutorizado] = useState(null);

  // Apenas identifica a conta logada; nenhum teste roda ao abrir a página.
  useEffect(() => {
    base44.auth.me().then((u) => setAutorizado(contaAutorizada(u))).catch(() => setAutorizado(false));
  }, []);

  if (autorizado === null) {
    return <div className="flex justify-center p-10"><Loader2 className="animate-spin text-muted-foreground" /></div>;
  }
  if (!autorizado) {
    return <div className="max-w-xl mx-auto p-10 text-center text-muted-foreground">Acesso não permitido.</div>;
  }

  const rodar = async () => {
    setRodando(true);
    try { setDados(await executarDiagnostico()); } finally { setRodando(false); }
  };

  return (
    <div className="max-w-4xl mx-auto p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Diagnóstico de segurança (temporário)</h1>
        <p className="text-sm text-muted-foreground">Executa no servidor, com a sua sessão, as operações que devem ser bloqueadas.</p>
      </div>
      <Button onClick={rodar} disabled={rodando} id="rodar-diagnostico">
        {rodando && <Loader2 className="animate-spin" />} Executar diagnóstico
      </Button>
      {dados && (
        <div className="space-y-3" id="resultado-diagnostico">
          <div className="text-sm bg-muted p-3 rounded-md font-mono break-all">
            Conta: {dados.conta.email} | id {dados.conta.id} | papel {dados.conta.role} | empresa {dados.conta.empresa_id} | perfil {dados.conta.perfil_interno} | {dados.executadoEm}
          </div>
          <p className="font-semibold">
            {dados.resultados.filter((r) => r.ok).length} de {dados.resultados.length} verificações aprovadas
          </p>
          {dados.resultados.map((r, i) => (
            <div key={i} className="flex gap-3 border rounded-md p-3 text-sm">
              {r.ok ? <CheckCircle2 className="text-success shrink-0" /> : <XCircle className="text-destructive shrink-0" />}
              <div>
                <p className="font-medium">{r.teste}</p>
                <p className="text-muted-foreground">Resposta: {r.resposta}</p>
                {r.valorAntes !== undefined && <p className="text-muted-foreground">Antes: {r.valorAntes} | Depois: {r.valorDepois}</p>}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}