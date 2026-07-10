import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/lib/AuthContext';
import { Building2, Mail, LogOut, Shield, Clock, ArrowLeft, Calendar, Activity } from 'lucide-react';
import { safeFormat } from '@/utils/platformData';

export default function PlatformConta() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <div className="p-4 sm:p-6 max-w-2xl mx-auto">
      <div className="mb-6">
        <h1 className="text-xl sm:text-2xl font-bold text-white">Minha Conta</h1>
        <p className="text-sm text-slate-400 mt-0.5">Configurações do administrador da plataforma</p>
      </div>

      <button onClick={() => navigate('/platform')}
        className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 hover:bg-indigo-500/20 text-sm font-medium transition-colors mb-4">
        <ArrowLeft className="w-4 h-4" /> Voltar para Visão Geral
      </button>

      <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 mb-4">
        <div className="flex items-center gap-4 mb-6">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center shadow-lg shadow-indigo-500/20">
            <Building2 className="w-8 h-8 text-white" />
          </div>
          <div>
            <p className="text-lg font-bold text-white">{user?.full_name || 'Administrador'}</p>
            <p className="text-sm text-slate-400">Administrador da Plataforma</p>
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex items-center gap-3 p-3 rounded-lg bg-slate-800/30">
            <Mail className="w-4 h-4 text-slate-500 flex-shrink-0" />
            <div className="min-w-0">
              <p className="text-xs text-slate-500">E-mail</p>
              <p className="text-sm text-slate-200 truncate">{user?.email}</p>
            </div>
          </div>
          <div className="flex items-center gap-3 p-3 rounded-lg bg-slate-800/30">
            <Shield className="w-4 h-4 text-slate-500 flex-shrink-0" />
            <div>
              <p className="text-xs text-slate-500">Função</p>
              <p className="text-sm text-slate-200 capitalize">{user?.role || 'admin'}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 mb-4">
        <div className="flex items-center gap-2 mb-4">
          <Clock className="w-4 h-4 text-indigo-400" />
          <h2 className="text-sm font-semibold text-white">Registro de Acesso</h2>
        </div>
        <div className="space-y-3">
          <div className="flex items-center gap-3 p-3 rounded-lg bg-slate-800/30">
            <Calendar className="w-4 h-4 text-slate-500 flex-shrink-0" />
            <div>
              <p className="text-xs text-slate-500">Conta criada em</p>
              <p className="text-sm text-slate-200">{safeFormat(user?.created_date, "dd 'de' MMMM 'de' yyyy 'às' HH:mm")}</p>
            </div>
          </div>
          <div className="flex items-center gap-3 p-3 rounded-lg bg-slate-800/30">
            <Activity className="w-4 h-4 text-slate-500 flex-shrink-0" />
            <div>
              <p className="text-xs text-slate-500">Última atualização de sessão</p>
              <p className="text-sm text-slate-200">{safeFormat(user?.updated_date, "dd 'de' MMMM 'de' yyyy 'às' HH:mm")}</p>
              <p className="text-[11px] text-slate-600 mt-0.5">Baseado no registro do usuário — reflete a última vez que a sessão foi atualizada</p>
            </div>
          </div>
        </div>
      </div>

      <button onClick={handleLogout}
        className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 hover:bg-red-500/20 text-sm font-medium transition-colors">
        <LogOut className="w-4 h-4" /> Sair da plataforma
      </button>
    </div>
  );
}