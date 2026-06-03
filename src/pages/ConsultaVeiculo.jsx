import { useState } from 'react';
import { base44 } from '@/api/base44Client';
import PageHeader from '@/components/shared/PageHeader';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Search, Car, AlertCircle, CheckCircle } from 'lucide-react';
import { toast } from 'sonner';

export default function ConsultaVeiculo() {
  const [placa, setPlaca] = useState('');
  const [loading, setLoading] = useState(false);
  const [resultado, setResultado] = useState(null);

  async function consultar() {
    if (!placa.trim()) return;
    setLoading(true);
    setResultado(null);
    const placaFormatada = placa.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
    const res = await base44.integrations.Core.InvokeLLM({
      prompt: `Simule os dados de consulta de um veículo com a placa brasileira ${placaFormatada}. 
      Retorne dados fictícios mas realistas como se fosse uma consulta ao DETRAN. 
      Inclua: modelo, marca, ano de fabricação, ano do modelo, cor, combustível, município de emplacamento, situação (Regular/Com pendência), RENAVAM (fictício de 11 dígitos), e se há multas pendentes (sim/não, quantidade fictícia).`,
      response_json_schema: {
        type: 'object',
        properties: {
          placa: { type: 'string' },
          marca: { type: 'string' },
          modelo: { type: 'string' },
          ano_fabricacao: { type: 'number' },
          ano_modelo: { type: 'number' },
          cor: { type: 'string' },
          combustivel: { type: 'string' },
          municipio: { type: 'string' },
          situacao: { type: 'string' },
          renavam: { type: 'string' },
          multas_pendentes: { type: 'boolean' },
          quantidade_multas: { type: 'number' },
          observacoes: { type: 'string' },
        },
      },
    });
    setResultado(res);
    setLoading(false);
  }

  const campos = resultado ? [
    { label: 'Placa', value: placa.toUpperCase() },
    { label: 'Marca', value: resultado.marca },
    { label: 'Modelo', value: resultado.modelo },
    { label: 'Ano Fab. / Modelo', value: `${resultado.ano_fabricacao} / ${resultado.ano_modelo}` },
    { label: 'Cor', value: resultado.cor },
    { label: 'Combustível', value: resultado.combustivel },
    { label: 'Município', value: resultado.municipio },
    { label: 'RENAVAM', value: resultado.renavam },
  ] : [];

  return (
    <div className="p-6 max-w-2xl mx-auto">
      <PageHeader title="Consulta de Veículo" subtitle="Consulte dados de um veículo pela placa" />

      <div className="bg-card rounded-xl border border-border p-6 shadow-sm mb-6">
        <div className="flex gap-3">
          <div className="relative flex-1">
            <Car className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              value={placa}
              onChange={e => setPlaca(e.target.value.toUpperCase())}
              placeholder="Digite a placa (ex: ABC1234 ou ABC1D23)"
              className="pl-9 text-lg font-mono tracking-widest uppercase"
              maxLength={8}
              onKeyDown={e => e.key === 'Enter' && consultar()}
            />
          </div>
          <Button onClick={consultar} disabled={loading || !placa.trim()} className="gap-2 px-6">
            {loading ? (
              <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : (
              <Search className="w-4 h-4" />
            )}
            {loading ? 'Consultando...' : 'Consultar'}
          </Button>
        </div>
        <p className="text-xs text-muted-foreground mt-3">
          💡 Aceita placas no formato antigo (ABC-1234) e Mercosul (ABC1D23)
        </p>
      </div>

      {resultado && (
        <div className="bg-card rounded-xl border border-border shadow-sm overflow-hidden">
          {/* Status */}
          <div className={`p-4 flex items-center gap-3 ${resultado.situacao?.toLowerCase().includes('regular') ? 'bg-green-50 border-b border-green-100' : 'bg-red-50 border-b border-red-100'}`}>
            {resultado.situacao?.toLowerCase().includes('regular')
              ? <CheckCircle className="w-5 h-5 text-green-600" />
              : <AlertCircle className="w-5 h-5 text-red-600" />
            }
            <div>
              <p className={`font-semibold text-sm ${resultado.situacao?.toLowerCase().includes('regular') ? 'text-green-800' : 'text-red-800'}`}>
                Situação: {resultado.situacao}
              </p>
              {resultado.multas_pendentes && (
                <p className="text-xs text-red-600 mt-0.5">
                  ⚠️ {resultado.quantidade_multas} multa(s) pendente(s)
                </p>
              )}
            </div>
          </div>

          {/* Dados */}
          <div className="p-5">
            <div className="grid grid-cols-2 gap-4">
              {campos.map(c => (
                <div key={c.label}>
                  <p className="text-xs text-muted-foreground">{c.label}</p>
                  <p className="text-sm font-semibold text-foreground mt-0.5">{c.value || '—'}</p>
                </div>
              ))}
            </div>
            {resultado.observacoes && (
              <div className="mt-4 p-3 bg-muted rounded-lg">
                <p className="text-xs text-muted-foreground">{resultado.observacoes}</p>
              </div>
            )}
          </div>

          <div className="px-5 pb-4">
            <p className="text-xs text-muted-foreground italic">* Dados simulados para demonstração. Integre com API oficial do DETRAN para dados reais.</p>
          </div>
        </div>
      )}
    </div>
  );
}