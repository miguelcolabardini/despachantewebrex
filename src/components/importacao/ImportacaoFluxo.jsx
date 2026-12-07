import { Button } from '@/components/ui/button';
import { CheckCircle2 } from 'lucide-react';
import ImportUpload from '@/components/importacao/ImportUpload';
import ImportMapping from '@/components/importacao/ImportMapping';
import ImportPreview from '@/components/importacao/ImportPreview';

export default function ImportacaoFluxo({ imp }) {
  if (imp.step === 'mapping') return <ImportMapping imp={imp} />;
  if (imp.step === 'preview') return <ImportPreview imp={imp} />;
  if (imp.step === 'result' && imp.resultado) {
    const r = imp.resultado;
    return (
      <div className="flex flex-col items-center gap-3 py-4 text-center">
        <div className="w-12 h-12 rounded-full bg-success/10 flex items-center justify-center">
          <CheckCircle2 className="w-6 h-6 text-success" />
        </div>
        <p className="text-sm">
          <strong>{r.criados}</strong> registro(s) de {imp.config.label} importado(s)
          {r.atualizados > 0 && <>, <strong>{r.atualizados}</strong> atualizado(s)</>}
          {r.ignorados > 0 && <>, {r.ignorados} já cadastrado(s) ignorado(s)</>}
          {r.comErro > 0 && <>, {r.comErro} linha(s) com erro não importada(s)</>}.
        </p>
        <Button variant="outline" size="sm" onClick={imp.reset}>Importar outra planilha</Button>
      </div>
    );
  }
  return <ImportUpload imp={imp} />;
}