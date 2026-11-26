import { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Mail, UserPlus, XCircle, Send, Loader2, Clock, CheckCircle2, Copy, KeyRound, RefreshCw, ExternalLink } from 'lucide-react';
import { toast } from 'sonner';
import { safeFormat } from '@/utils/platformData';

export default function PlatformConvites() {
  const queryClient = useQueryClient();
  const [email, setEmail] = useState('');
  const [nomeEmpresa, setNomeEmpresa] = useState('');
  const [plano, setPlano] = useState('start');
  const [perfil, setPerfil] = useState('administrador');
  const [validadeDias, setValidadeDias] = useState(30);
  const [criando, setCriando] = useState(false);
  const [actionLoading, setActionLoading] = useState(null);
  const [codigoGerado, setCodigoGerado] = useState(null);

  const { data: convites = [] } = useQuery({
    queryKey: ['convites_beta'],
    queryFn: async () => {
      const res = await base44.functions.invoke('gerenciarConviteBeta', { action: 'listar' });
      return res.data?.convites || [];
    },
  });

  const handleCriar = async (e) => {
    e.preventDefault();
    setCriando(true);
    try {
      const res = await base44.functions.invoke('gerenciarConviteBeta', {
        action: 'criar',
        email,
        nome_empresa: nomeEmpresa,
        plano,
        perfil,
        validade_dias: Number(validadeDias)
      });
      setCodigoGerado(res.data);
      toast.success('Código de acesso gerado!');
      setEmail(''); setNomeEmpresa(''); setPlano('start'); setPerfil('administrador'); setValidadeDias(30);
      queryClient.invalidateQueries({ queryKey: ['convites_beta'] });
    } catch (err) {
      toast.error(err.response?.data?.error || 'Erro ao criar convite');
    } finally {
      setCriando(false);
    }
  };

  const handleCancelar = async (conviteId) => {
    setActionLoading(conviteId + '_cancel');
    try {
      await base44.functions.invoke('gerenciarConviteBeta', { action: 'cancelar', convite_id: conviteId });
      toast.success('Convite cancelado');
      queryClient.invalidateQueries({ queryKey: ['convites_beta'] });
    } catch {
      toast.error('Erro ao cancelar convite');
    } finally {
      setActionLoading(null);
    }
  };

  const handleReenviar = async (conviteId) => {
    setActionLoading(conviteId + '_resend');
    try {
      await base44.functions.invoke('gerenciarConviteBeta', { action: 'reenviar', convite_id: conviteId });
      toast.success('Convite reenviado');
      queryClient.invalidateQueries({ queryKey: ['convites_beta'] });
    } catch {
      toast.error('Erro ao reenviar convite');
    } finally {
      setActionLoading(null);
    }
  };

  const handleCopyLink = (token) => {
    const link = `${window.location.origin}/convite/${token}`;
    navigator.clipboard.writeText(link);
    toast.success('Link copiado!');
  };

  const handleCopyCodigo = (token) => {
    navigator.clipboard.writeText(token);
    toast.success('Código copiado: ' + token);
  };

  const statusConfig = {
    pendente: { label: 'Pendente', color: 'text-amber-400 bg-amber-500/10', icon: Clock },
    aceito: { label: 'Aceito', color: 'text-emerald-400 bg-emerald-500/10', icon: CheckCircle2 },
    cancelado: { label: 'Cancelado', color: 'text-red-400 bg-red-500/10', icon: XCircle },
    expirado: { label: 'Expirado', color: 'text-slate-400 bg-slate-500/10', icon: XCircle },
  };

  const stats = {
    total: convites.length,
    pendentes: convites.filter(c => c.status === 'pendente').length,
    aceitos: convites.filter(c => c.status === 'aceito').length,
    cancelados: convites.filter(c => c.status === 'cancelado' || c.status === 'expirado').length,
  };

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto">
      <div className="mb-6">
        <h1 className="text-xl sm:text-2xl font-bold text-white">Convites de Acesso Antecipado</h1>
        <p className="text-sm text-slate-400 mt-0.5">Gerencie quem pode acessar a plataforma durante o acesso antecipado</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500 uppercase tracking-wide">Total</p>
          <p className="text-2xl font-bold text-white mt-1">{stats.total}</p>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500 uppercase tracking-wide">Pendentes</p>
          <p className="text-2xl font-bold text-amber-400 mt-1">{stats.pendentes}</p>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500 uppercase tracking-wide">Aceitos</p>
          <p className="text-2xl font-bold text-emerald-400 mt-1">{stats.aceitos}</p>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500 uppercase tracking-wide">Cancelados</p>
          <p className="text-2xl font-bold text-slate-500 mt-1">{stats.cancelados}</p>
        </div>
      </div>

      {/* Código gerado — destaque */}
      {codigoGerado && (
        <Card className="bg-emerald-500/5 border-emerald-500/20 p-5 mb-6">
          <div className="flex items-center gap-2 mb-3">
            <KeyRound className="w-5 h-5 text-emerald-400" />
            <h3 className="text-sm font-semibold text-white">Código de Acesso Gerado!</h3>
          </div>
          <p className="text-xs text-slate-400 mb-3">Compartilhe este código com o colaborador via WhatsApp, Telegram ou outro canal. Ele deverá acessar o link abaixo ou digitar o código na tela de cadastro.</p>
          <div className="flex flex-col sm:flex-row gap-3 items-stretch">
            <div className="flex-1 flex items-center gap-3 bg-slate-900 border border-slate-700 rounded-lg px-4 py-3">
              <KeyRound className="w-5 h-5 text-emerald-400 flex-shrink-0" />
              <div>
                <p className="text-xs text-slate-500">Código de acesso</p>
                <p className="text-lg font-bold text-emerald-400 tracking-wider font-mono">{codigoGerado.codigo}</p>
              </div>
            </div>
            <Button className="bg-emerald-600 hover:bg-emerald-700 text-white" onClick={() => handleCopyCodigo(codigoGerado.codigo)}>
              <Copy className="w-4 h-4 mr-2" /> Copiar código
            </Button>
            <Button variant="outline" className="border-slate-700 text-slate-300 hover:text-white" onClick={() => handleCopyLink(codigoGerado.token)}>
              <ExternalLink className="w-4 h-4 mr-2" /> Copiar link
            </Button>
            <Button variant="ghost" className="text-slate-400" onClick={() => setCodigoGerado(null)}>
              <XCircle className="w-4 h-4" />
            </Button>
          </div>
        </Card>
      )}

      {/* Formulário de criação */}
      <Card className="bg-slate-900 border-slate-800 p-5 mb-6">
        <div className="flex items-center gap-2 mb-4">
          <UserPlus className="w-5 h-5 text-indigo-400" />
          <h3 className="text-sm font-semibold text-white">Novo Convite</h3>
        </div>
        <form onSubmit={handleCriar} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          <div className="space-y-1">
            <Label className="text-slate-300">E-mail (opcional)</Label>
            <Input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="empresa@email.com (referência)" className="bg-slate-800 border-slate-700 text-white" />
          </div>
          <div className="space-y-1">
            <Label className="text-slate-300">Nome da Empresa</Label>
            <Input value={nomeEmpresa} onChange={e => setNomeEmpresa(e.target.value)} placeholder="Despachante XYZ" className="bg-slate-800 border-slate-700 text-white" />
          </div>
          <div className="space-y-1">
            <Label className="text-slate-300">Plano</Label>
            <Select value={plano} onValueChange={setPlano}>
              <SelectTrigger className="bg-slate-800 border-slate-700 text-white"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="start">Start</SelectItem>
                <SelectItem value="pro">Pro</SelectItem>
                <SelectItem value="premium">Premium</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-slate-300">Perfil</Label>
            <Select value={perfil} onValueChange={setPerfil}>
              <SelectTrigger className="bg-slate-800 border-slate-700 text-white"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="administrador">Administrador</SelectItem>
                <SelectItem value="financeiro">Financeiro</SelectItem>
                <SelectItem value="atendimento">Atendimento</SelectItem>
                <SelectItem value="operacional">Operacional</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-slate-300">Validade (dias)</Label>
            <Input type="number" value={validadeDias} onChange={e => setValidadeDias(e.target.value)} min="1" max="365" className="bg-slate-800 border-slate-700 text-white" />
          </div>
          <div className="flex items-end">
            <Button type="submit" disabled={criando} className="w-full bg-indigo-600 hover:bg-indigo-700 text-white">
              {criando ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Gerando...</> : <><KeyRound className="w-4 h-4 mr-2" /> Gerar Código</>}
            </Button>
          </div>
        </form>
      </Card>

      {/* Lista de convites */}
      <Card className="bg-slate-900 border-slate-800 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-800">
          <h3 className="text-sm font-semibold text-white">Convites Enviados ({convites.length})</h3>
        </div>
        <div className="divide-y divide-slate-800">
          {convites.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500">Nenhum convite enviado ainda.</div>
          ) : convites.map(c => {
            const sc = statusConfig[c.status] || statusConfig.pendente;
            const SIcon = sc.icon;
            return (
              <div key={c.id} className="flex flex-col sm:flex-row sm:items-center gap-3 px-5 py-4 hover:bg-slate-800/30">
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${sc.color}`}>
                    <SIcon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 mb-0.5">
                      <p className="text-sm font-medium text-white truncate">{c.email || c.nome_empresa || 'Convite'}</p>
                      {c.status === 'pendente' && (
                        <span className="text-xs font-mono font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded">{c.token}</span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 truncate">
                      {c.nome_empresa || '—'} · {c.plano} · Criado em {safeFormat(c.criado_em || c.created_date, 'dd/MM/yyyy')}
                      {c.validade && ` · Expira em ${safeFormat(c.validade, 'dd/MM/yyyy')}`}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <span className={`text-xs px-2 py-0.5 rounded-full ${sc.color}`}>{sc.label}</span>
                  {c.status === 'pendente' && (
                    <>
                      <Button size="sm" variant="ghost" className="text-emerald-400 hover:text-emerald-300 h-8" onClick={() => handleCopyCodigo(c.token)} title="Copiar código de acesso">
                        <KeyRound className="w-3.5 h-3.5" />
                      </Button>
                      <Button size="sm" variant="ghost" className="text-slate-400 hover:text-white h-8" onClick={() => handleCopyLink(c.token)} title="Copiar link completo">
                        <ExternalLink className="w-3.5 h-3.5" />
                      </Button>
                      <Button size="sm" variant="ghost" className="text-indigo-400 hover:text-indigo-300 h-8" disabled={actionLoading === c.id + '_resend'} onClick={() => handleReenviar(c.id)} title="Renovar validade">
                        {actionLoading === c.id + '_resend' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                      </Button>
                      <Button size="sm" variant="ghost" className="text-red-400 hover:text-red-300 h-8" disabled={actionLoading === c.id + '_cancel'} onClick={() => handleCancelar(c.id)} title="Cancelar convite">
                        {actionLoading === c.id + '_cancel' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <XCircle className="w-3.5 h-3.5" />}
                      </Button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}