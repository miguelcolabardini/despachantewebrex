import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { useAuth } from '@/lib/AuthContext';
import { resolveEmpresaId } from '@/utils/tenantHelper';
import PageHeader from '@/components/shared/PageHeader';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { UserPlus, UserMinus, Mail, ShieldCheck, AlertCircle, Users, Clock, X, Info } from 'lucide-react';
import { toast } from 'sonner';
import { PERFIS, getPerfil, getPerfilLabel, getPerfilColor } from '@/utils/permissoes';

export default function Equipe() {
  const qc = useQueryClient();
  const { user } = useAuth();
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [invitePerfil, setInvitePerfil] = useState('funcionario');
  const [inviting, setInviting] = useState(false);

  const { data: usuarios = [], isLoading } = useQuery({
    queryKey: ['equipe_usuarios'],
    queryFn: async () => {
      const res = await base44.functions.invoke('listarEquipe', {});
      if (res.data?.error) throw new Error(res.data.error);
      return res.data?.usuarios || [];
    },
  });

  const { data: convites = [] } = useQuery({
    queryKey: ['convites_equipe'],
    queryFn: () => base44.entities.ConviteEquipe.filter({ empresa_id: resolveEmpresaId(user) }),
  });

  const { data: planos = [] } = useQuery({
    queryKey: ['plano_empresa_equipe'],
    queryFn: () => base44.entities.PlanoEmpresa.filter({ empresa_id: resolveEmpresaId(user) }),
  });

  const plano = planos[0];
  const limiteUsuarios = plano?.usuarios_limite ?? 1;
  const funcionariosCount = usuarios.filter(u => u.id !== user.id).length;
  const convitesPendentes = convites.filter(c => c.status === 'pendente');
  const totalAssentos = funcionariosCount + convitesPendentes.length;
  const limiteOk = limiteUsuarios === -1 || totalAssentos < limiteUsuarios;

  // Só o dono da empresa (ou super_admin) desliga funcionários.
  const podeDesligar = !!user && (user.role === 'super_admin' || !user.empresa_id || user.empresa_id === user.id);

  const desligarMutation = useMutation({
    mutationFn: async (usuarioId) => {
      const res = await base44.functions.invoke('desligarFuncionario', { usuario_id: usuarioId });
      if (res.data?.error) throw new Error(res.data.error);
      return res.data;
    },
    onSuccess: () => {
      qc.invalidateQueries(['equipe_usuarios']);
      qc.invalidateQueries(['convites_equipe']);
      toast.success('Funcionário desligado da empresa.');
    },
    onError: (err) => toast.error(err?.response?.data?.error || err?.message || 'Erro ao desligar funcionário.'),
  });

  function confirmarDesligar(u) {
    const nome = u.full_name || u.email;
    if (!window.confirm(`Desligar ${nome}? Ele perde o acesso aos dados da empresa. O histórico permanece.`)) return;
    desligarMutation.mutate(u.id);
  }

  const updatePerfilMutation = useMutation({
    mutationFn: async ({ userId, perfil }) => {
      const res = await base44.functions.invoke('atualizarPerfilEquipe', { usuario_id: userId, perfil_interno: perfil });
      if (res.data?.error) throw new Error(res.data.error);
      return res.data;
    },
    onSuccess: () => {
      qc.invalidateQueries(['equipe_usuarios']);
      toast.success('Perfil atualizado!');
    },
    onError: (err) => toast.error(err?.response?.data?.error || 'Erro ao atualizar perfil.'),
  });

  const cancelarConviteMutation = useMutation({
    mutationFn: (conviteId) => base44.entities.ConviteEquipe.update(conviteId, { status: 'cancelado' }),
    onSuccess: () => {
      qc.invalidateQueries(['convites_equipe']);
      toast.success('Convite cancelado.');
    },
  });

  async function handleInvite() {
    if (!inviteEmail.trim()) return;
    if (!limiteOk) {
      toast.error(`Limite de usuários do plano atingido (${limiteUsuarios}).`);
      return;
    }
    setInviting(true);
    try {
      const email = inviteEmail.trim().toLowerCase();
      // Criação, limite de assentos e envios ficam no servidor.
      const res = await base44.functions.invoke('criarConviteEquipe', { email, perfil_interno: invitePerfil });
      if (res.data?.error) throw new Error(res.data.error);

      toast.success(`Convite enviado para ${email}! O funcionário será vinculado automaticamente ao fazer login.`);
      qc.invalidateQueries(['convites_equipe']);
      setInviteOpen(false);
      setInviteEmail('');
      setInvitePerfil('funcionario');
    } catch (e) {
      toast.error(e?.response?.data?.error || e.message || 'Erro ao enviar convite.');
    } finally {
      setInviting(false);
    }
  }

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <PageHeader
        title="Equipe"
        subtitle="Gerencie funcionários e seus perfis de acesso"
        action={
          <Button onClick={() => setInviteOpen(true)} disabled={!limiteOk} className="gap-2">
            <UserPlus className="w-4 h-4" /> Convidar Funcionário
          </Button>
        }
      />

      {/* Plano info */}
      <div className="bg-card rounded-xl border border-border shadow-sm p-4 mb-5 flex items-center gap-4">
        <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
          <Users className="w-5 h-5 text-primary" />
        </div>
        <div className="flex-1">
          <p className="text-sm font-semibold">Limite de Usuários do Plano</p>
          <p className="text-xs text-muted-foreground">
            {limiteUsuarios === -1
              ? 'Ilimitado'
              : `${totalAssentos} de ${limiteUsuarios} assentos ocupados (${funcionariosCount} ativos + ${convitesPendentes.length} convites pendentes)`}
          </p>
        </div>
        {!limiteOk && (
          <span className="flex items-center gap-1 text-xs text-destructive font-medium">
            <AlertCircle className="w-3.5 h-3.5" /> Limite atingido
          </span>
        )}
      </div>

      {/* Convites pendentes */}
      {convitesPendentes.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 mb-5">
          <div className="flex items-center gap-2 mb-3">
            <Clock className="w-4 h-4 text-amber-600" />
            <h2 className="text-sm font-semibold text-amber-800">Convites Pendentes ({convitesPendentes.length})</h2>
          </div>
          <div className="space-y-2">
            {convitesPendentes.map(c => (
              <div key={c.id} className="flex items-center gap-3 p-2.5 rounded-lg bg-card border border-amber-500/30">
                <div className="w-8 h-8 rounded-full bg-amber-100 flex items-center justify-center flex-shrink-0">
                  <Mail className="w-3.5 h-3.5 text-amber-600" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-foreground truncate">{c.email}</p>
                  <p className="text-xs text-muted-foreground">Perfil: {getPerfilLabel(c.perfil_interno)}</p>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-7 text-xs text-destructive hover:bg-red-50"
                  onClick={() => cancelarConviteMutation.mutate(c.id)}
                >
                  <X className="w-3 h-3 mr-1" /> Cancelar
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Lista de usuários */}
      <div className="bg-card rounded-xl border border-border shadow-sm">
        <div className="px-5 py-4 border-b border-border flex items-center gap-2">
          <Users className="w-4 h-4 text-primary" />
          <h2 className="text-sm font-semibold">Membros da Equipe</h2>
          <span className="text-xs text-muted-foreground">({usuarios.length})</span>
        </div>

        {isLoading ? (
          <div className="p-5 space-y-3">{[...Array(3)].map((_, i) => <div key={i} className="h-14 bg-muted animate-pulse rounded-lg" />)}</div>
        ) : (
          <div className="divide-y divide-border">
            {usuarios.map(u => {
              const isSelf = u.id === user.id;
              const perfil = getPerfil(u);
              return (
                <div key={u.id} className="flex items-center gap-4 px-5 py-4 hover:bg-muted/30 transition-colors">
                  <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                    <span className="text-sm font-bold text-primary">
                      {(u.full_name || u.email || '?').charAt(0).toUpperCase()}
                    </span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-semibold text-foreground">{u.full_name || 'Sem nome'}</p>
                      {isSelf && <span className="text-[10px] bg-primary/10 text-primary px-2 py-0.5 rounded-full font-medium">Você</span>}
                      {u.role === 'super_admin' && <span className="text-[10px] bg-red-100 text-red-700 px-2 py-0.5 rounded-full font-medium">Super Admin</span>}
                    </div>
                    <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                      <Mail className="w-3 h-3" /> {u.email}
                    </p>
                  </div>
                  {isSelf || u.role === 'super_admin' ? (
                    <span className={`text-xs px-3 py-1.5 rounded-full font-medium ${getPerfilColor(perfil)}`}>
                      {getPerfilLabel(perfil)}
                    </span>
                  ) : (
                    <Select
                      value={perfil}
                      onValueChange={(v) => updatePerfilMutation.mutate({ userId: u.id, perfil: v })}
                    >
                      <SelectTrigger className="w-40 h-8 text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {PERFIS.map(p => (
                          <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                  {!isSelf && u.role !== 'super_admin' && podeDesligar && (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-8 text-xs text-destructive hover:bg-red-50"
                      onClick={() => confirmarDesligar(u)}
                      disabled={desligarMutation.isPending}
                    >
                      <UserMinus className="w-3.5 h-3.5 mr-1" /> Desligar
                    </Button>
                  )}
                </div>
              );
            })}
            {usuarios.length <= 1 && convitesPendentes.length === 0 && (
              <div className="py-12 text-center text-muted-foreground">
                <Users className="w-10 h-10 mx-auto mb-3 opacity-30" />
                <p className="font-medium">Nenhum funcionário cadastrado</p>
                <p className="text-xs mt-1">Convide membros para sua equipe</p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Matriz de permissões */}
      <div className="bg-card rounded-xl border border-border shadow-sm mt-5 p-5">
        <div className="flex items-center gap-2 mb-4">
          <ShieldCheck className="w-4 h-4 text-primary" />
          <h2 className="text-sm font-semibold">Permissões por Perfil</h2>
        </div>
        <div className="space-y-2">
          {PERFIS.map(p => (
            <div key={p.value} className="flex items-start gap-3 py-2 border-b border-border last:border-0">
              <span className={`text-xs px-2.5 py-1 rounded-full font-medium flex-shrink-0 ${p.color}`}>{p.label}</span>
              <p className="text-xs text-muted-foreground pt-0.5">{p.desc}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Dialog de convite */}
      <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <UserPlus className="w-4 h-4" /> Convidar Funcionário
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <Label>E-mail do funcionário *</Label>
              <Input
                type="email"
                value={inviteEmail}
                onChange={e => setInviteEmail(e.target.value)}
                placeholder="funcionario@email.com"
                className="mt-1"
              />
            </div>
            <div>
              <Label>Perfil de Acesso</Label>
              <Select value={invitePerfil} onValueChange={setInvitePerfil}>
                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {PERFIS.map(p => (
                    <SelectItem key={p.value} value={p.value}>
                      {p.label} — {p.desc}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Instruções claras */}
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 flex gap-2">
              <Info className="w-4 h-4 text-blue-500 flex-shrink-0 mt-0.5" />
              <div className="text-xs text-blue-800 space-y-1">
                <p className="font-semibold">Como o funcionário entra:</p>
                <p>1. Ele recebe um e-mail de convite neste endereço.</p>
                <p>2. Faz login com Google ou cria uma senha usando o <strong>mesmo e-mail</strong>.</p>
                <p>3. Pronto! Ele será vinculado à sua empresa automaticamente com o perfil escolhido — sem nenhum passo extra.</p>
              </div>
            </div>

            {convitesPendentes.length > 0 && (
              <p className="text-[11px] text-muted-foreground">
                Você tem {convitesPendentes.length} convite(s) pendente(s). Convites pendentes ocupam assentos do seu plano.
              </p>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setInviteOpen(false)}>Cancelar</Button>
            <Button onClick={handleInvite} disabled={!inviteEmail.trim() || inviting} className="gap-2">
              {inviting ? 'Enviando...' : 'Enviar Convite'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}