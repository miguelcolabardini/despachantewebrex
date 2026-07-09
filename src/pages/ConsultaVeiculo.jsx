import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { useAuth } from '@/lib/AuthContext';
import { resolveEmpresaId } from '@/utils/tenantHelper';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Car, Search, AlertTriangle, Shield, FileText, CheckCircle,
  Trash2, ExternalLink, Calendar, Building2
} from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';

export default function ConsultaVeiculo() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [placa, setPlaca] = useState('');
  const [renavam, setRenavam] = useState('');
  const [orgaoConsultado, setOrgaoConsultado] = useState('');
  const [resultado, setResultado] = useState('');
  const [observacoes, setObservacoes] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  const { data: consultas = [] } = useQuery({
    queryKey: ['consultas_veiculares'],
    queryFn: () => base44.entities.ConsultaVeicular.list('-created_date', 50),
  });

  async function registrarConsulta(e) {
    e.preventDefault();
    if (!placa.trim()) return;
    setLoading(true);
    setSuccess(false);
    try {
      await base44.entities.ConsultaVeicular.create({
        placa: placa.replace(/[^a-zA-Z0-9]/g, '').toUpperCase(),
        renavam,
        empresa_id: resolveEmpresaId(user),
        data_consulta: new Date().toISOString().split('T')[0],
        orgao_consultado: orgaoConsultado,
        resultado,
        observacoes,
      });
      setSuccess(true);
      setRenavam('');
      setOrgaoConsultado('');
      setResultado('');
      setObservacoes('');
      queryClient.invalidateQueries({ queryKey: ['consultas_veiculares'] });
      setTimeout(() => setSuccess(false), 3000);
    } catch (e) {
      // erro silencioso — formulário mantém os dados
    } finally {
      setLoading(false);
    }
  }

  async function excluir(id) {
    try {
      await base44.entities.ConsultaVeicular.delete(id);
      queryClient.invalidateQueries({ queryKey: ['consultas_veiculares'] });
    } catch (e) { /* ignora */ }
  }

  return (
    <div className="p-6 max-w-4xl mx-auto">
      {/* ── CABEÇALHO ── */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-foreground">Consulta Veicular</h1>
        <p className="text-sm text-muted-foreground mt-0.5">Registro manual de consultas realizadas</p>
      </div>

      {/* ── AVISO DE SEGURANÇA ── */}
      <div className="bg-red-50 border-2 border-red-200 rounded-xl p-5 mb-6">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-full bg-red-100 flex items-center justify-center flex-shrink-0 mt-0.5">
            <AlertTriangle className="w-5 h-5 text-red-600" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-red-800 mb-1">ATENÇÃO</h2>
            <p className="text-sm text-red-700">
              O sistema <strong>não possui integração oficial</strong> com órgãos de trânsito (DETRAN, SENATRAN, etc.).
            </p>
            <p className="text-sm text-red-700 mt-1">
              <strong>Nenhuma informação exibida deve ser considerada consulta oficial.</strong>
            </p>
            <p className="text-xs text-red-600 mt-2">
              Para consultas oficiais, acesse diretamente os portais dos órgãos competentes.
            </p>
          </div>
        </div>
      </div>

      {/* ── FORMULÁRIO DE REGISTRO ── */}
      <div className="bg-card rounded-xl border border-border shadow-sm p-6 mb-6">
        <div className="flex items-center gap-2 mb-5">
          <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
            <FileText className="w-4 h-4 text-primary" />
          </div>
          <h2 className="text-sm font-semibold text-foreground">Registro de Consulta Manual</h2>
        </div>

        <form onSubmit={registrarConsulta} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Placa *</Label>
              <div className="relative">
                <Car className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  value={placa}
                  onChange={e => setPlaca(e.target.value.toUpperCase())}
                  placeholder="ABC1234 ou ABC1D23"
                  className="pl-9 font-mono tracking-widest uppercase"
                  maxLength={8}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>RENAVAM</Label>
              <Input
                value={renavam}
                onChange={e => setRenavam(e.target.value.replace(/\D/g, ''))}
                placeholder="11 dígitos"
                className="font-mono"
                maxLength={11}
              />
            </div>

            <div className="space-y-2">
              <Label>Órgão consultado</Label>
              <div className="relative">
                <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  value={orgaoConsultado}
                  onChange={e => setOrgaoConsultado(e.target.value)}
                  placeholder="Ex: DETRAN-SP, SENATRAN"
                  className="pl-9"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Data da consulta</Label>
              <div className="relative">
                <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  value={new Date().toLocaleDateString('pt-BR')}
                  disabled
                  className="pl-9 bg-muted/30"
                />
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <Label>Resultado informado pelo despachante</Label>
            <Textarea
              value={resultado}
              onChange={e => setResultado(e.target.value)}
              placeholder="Registre aqui as informações obtidas na consulta oficial..."
              rows={3}
            />
          </div>

          <div className="space-y-2">
            <Label>Observações adicionais</Label>
            <Textarea
              value={observacoes}
              onChange={e => setObservacoes(e.target.value)}
              placeholder="Anotações relevantes sobre a consulta..."
              rows={2}
            />
          </div>

          <div className="flex items-center gap-4">
            <Button type="submit" disabled={loading || !placa.trim()} className="gap-2">
              {loading ? (
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <Shield className="w-4 h-4" />
              )}
              {loading ? 'Registrando...' : 'Registrar Consulta'}
            </Button>

            {success && (
              <span className="text-sm text-green-600 flex items-center gap-1">
                <CheckCircle className="w-4 h-4" /> Registro salvo com sucesso
              </span>
            )}
          </div>
        </form>
      </div>

      {/* ── HISTÓRICO DE CONSULTAS ── */}
      <div className="bg-card rounded-xl border border-border shadow-sm">
        <div className="flex items-center gap-2 px-5 py-4 border-b border-border">
          <Search className="w-4 h-4 text-primary" />
          <h2 className="text-sm font-semibold">Histórico de Consultas ({consultas.length})</h2>
        </div>

        {consultas.length === 0 ? (
          <div className="py-12 text-center text-muted-foreground text-sm">
            Nenhuma consulta registrada ainda.
          </div>
        ) : (
          <div className="divide-y divide-border">
            {consultas.map(c => (
              <div key={c.id} className="px-5 py-4 hover:bg-muted/20 transition-colors">
                <div className="flex items-start justify-between">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-3 mb-1">
                      <span className="px-2 py-0.5 rounded text-xs font-mono font-bold bg-primary/10 text-primary">
                        {c.placa}
                      </span>
                      {c.orgao_consultado && (
                        <span className="text-xs text-muted-foreground flex items-center gap-1">
                          <Building2 className="w-3 h-3" /> {c.orgao_consultado}
                        </span>
                      )}
                      <span className="text-xs text-muted-foreground flex items-center gap-1">
                        <Calendar className="w-3 h-3" />
                        {c.data_consulta ? format(parseISO(c.data_consulta), 'dd/MM/yyyy') : '—'}
                      </span>
                    </div>
                    {c.renavam && (
                      <p className="text-xs text-muted-foreground mb-1">RENAVAM: {c.renavam}</p>
                    )}
                    {c.resultado && (
                      <p className="text-sm text-foreground/80 mt-1 line-clamp-2">{c.resultado}</p>
                    )}
                    {c.observacoes && (
                      <p className="text-xs text-muted-foreground mt-1 italic line-clamp-1">{c.observacoes}</p>
                    )}
                  </div>
                  <button
                    onClick={() => excluir(c.id)}
                    className="p-1.5 rounded-lg hover:bg-red-50 text-muted-foreground hover:text-red-500 transition-colors flex-shrink-0 ml-3"
                    title="Excluir registro"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ── LINKS OFICIAIS ── */}
      <div className="mt-6 bg-card rounded-xl border border-border shadow-sm p-5">
        <div className="flex items-center gap-2 mb-3">
          <ExternalLink className="w-4 h-4 text-primary" />
          <h2 className="text-sm font-semibold">Links para consulta oficial</h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm">
          <a href="https://portalservicos.senatran.serpro.gov.br/" target="_blank" rel="noopener noreferrer"
             className="flex items-center gap-2 p-3 rounded-lg bg-muted/40 hover:bg-muted transition-colors text-primary">
            <ExternalLink className="w-3.5 h-3.5 flex-shrink-0" />
            Portal SENATRAN
          </a>
          <a href="https://www.detran.sp.gov.br/" target="_blank" rel="noopener noreferrer"
             className="flex items-center gap-2 p-3 rounded-lg bg-muted/40 hover:bg-muted transition-colors text-primary">
            <ExternalLink className="w-3.5 h-3.5 flex-shrink-0" />
            DETRAN-SP
          </a>
        </div>
      </div>
    </div>
  );
}