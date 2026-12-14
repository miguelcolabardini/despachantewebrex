import { Toaster } from "@/components/ui/toaster"
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClientInstance } from '@/lib/query-client'
import { BrowserRouter as Router, Route, Routes, Navigate } from 'react-router-dom';
import PageNotFound from './lib/PageNotFound';
import { AuthProvider, useAuth } from '@/lib/AuthContext';
import UserNotRegisteredError from '@/components/UserNotRegisteredError';
import AppLayout from '@/components/layout/AppLayout';
import LandingPage from '@/pages/LandingPage';
import Dashboard from '@/pages/Dashboard';
import Clientes from '@/pages/Clientes';
import ClienteDetalhe from '@/pages/ClienteDetalhe';
import Veiculos from '@/pages/Veiculos';
import Processos from '@/pages/Processos';
import ProcessoNovo from '@/pages/ProcessoNovo';
import ProcessoDetalhe from '@/pages/ProcessoDetalhe';
import Financeiro from '@/pages/Financeiro';
import Relatorios from '@/pages/Relatorios';
import Configuracoes from '@/pages/Configuracoes';
import CentralNotificacoes from '@/pages/CentralNotificacoes';
import CentralPortal from '@/pages/CentralPortal';
import MinhaConta from '@/pages/MinhaConta';
import Equipe from '@/pages/Equipe';
import CentralAutomacoes from '@/pages/CentralAutomacoes';
import TransmissaoWhatsApp from '@/pages/TransmissaoWhatsApp';
import CampanhasSazonais from '@/pages/CampanhasSazonais';
import AdminSaaS from '@/pages/AdminSaaS';
import AdminGuard from '@/components/AdminGuard';
import DashboardEntry from '@/components/DashboardEntry';
import PlatformAdminLayout from '@/components/platform/PlatformAdminLayout';
import PlatformOverview from '@/pages/platform/PlatformOverview';
import PlatformEmpresas from '@/pages/platform/PlatformEmpresas';
import PlatformCreditos from '@/pages/platform/PlatformCreditos';
import PlatformPlanos from '@/pages/platform/PlatformPlanos';
import PlatformConta from '@/pages/platform/PlatformConta';
import PlatformEmpresaDetalhe from '@/pages/platform/PlatformEmpresaDetalhe';
import Orcamentos from '@/pages/Orcamentos';
import DiagnosticoSeguranca from '@/pages/DiagnosticoSeguranca'; // TEMPORÁRIO — Bloco 1
import Agendamentos from '@/pages/Agendamentos';
import Documentos from '@/pages/Documentos';
import NovoOrcamento from '@/pages/NovoOrcamento';
import Sobre from '@/pages/Sobre';
import Contato from '@/pages/Contato';
import TermosDeUso from '@/pages/TermosDeUso';
import PoliticaPrivacidade from '@/pages/PoliticaPrivacidade';
import Cookies from '@/pages/Cookies';
import Lgpd from '@/pages/Lgpd';
import CentralAjuda from '@/pages/CentralAjuda';
import Documentacao from '@/pages/Documentacao';
import StatusSistema from '@/pages/StatusSistema';
import Login from '@/pages/Login';
import ForgotPassword from '@/pages/ForgotPassword';
import ResetPassword from '@/pages/ResetPassword';
import Register from '@/pages/Register';
import Portal from '@/pages/Portal';
import PortalConsulta from '@/pages/PortalConsulta';
import PortalAssinatura from '@/pages/PortalAssinatura';
import AceitarConvite from '@/pages/AceitarConvite';
import PlatformConvites from '@/pages/platform/PlatformConvites';
import PlatformInscricoesBeta from '@/pages/platform/PlatformInscricoesBeta';
import PlatformFunil from '@/pages/platform/PlatformFunil';
import PlatformSeguranca from '@/pages/platform/PlatformSeguranca';
import PlatformLGPD from '@/pages/platform/PlatformLGPD';
import PlatformPedidosLGPD from '@/pages/platform/PlatformPedidosLGPD';
import CookieBanner from '@/components/CookieBanner';
import MarcaWebrex from '@/components/shared/MarcaWebrex';
import PlatformOperacao from '@/pages/platform/PlatformOperacao';
import PlatformSuporte from '@/pages/platform/PlatformSuporte';

const AuthenticatedApp = () => {
  const { isLoadingAuth, isLoadingPublicSettings, authError, navigateToLogin } = useAuth();

  if (isLoadingPublicSettings || isLoadingAuth) {
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4">
          <MarcaWebrex altura="h-12" />
          <div className="w-8 h-8 border-4 border-primary/20 border-t-primary rounded-full animate-spin" />
          <p className="text-sm text-muted-foreground">Carregando...</p>
        </div>
      </div>
    );
  }

  if (authError) {
    if (authError.type === 'user_not_registered') return <UserNotRegisteredError />;
    if (authError.type === 'auth_required') { navigateToLogin(); return null; }
    if (authError.type === 'beta_not_authorized') { window.location.href = '/login?error=beta_unauthorized'; return null; }
  }

  return (
    <Routes>
      {/* Landing page pública */}
      <Route path="/" element={<LandingPage />} />
      <Route path="/sobre" element={<Sobre />} />
      <Route path="/contato" element={<Contato />} />
      <Route path="/termos-de-uso" element={<TermosDeUso />} />
      <Route path="/politica-de-privacidade" element={<PoliticaPrivacidade />} />
      <Route path="/cookies" element={<Cookies />} />
      <Route path="/politica-de-cookies" element={<Cookies />} />
      <Route path="/lgpd" element={<Lgpd />} />
      <Route path="/ajuda" element={<CentralAjuda />} />
      <Route path="/documentacao" element={<Documentacao />} />
      <Route path="/status" element={<StatusSistema />} />

      {/* Auth — público */}
      <Route path="/login" element={<Login />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />

      {/* Cadastro — requer token de convite Beta */}
      <Route path="/register" element={<Register />} />

      {/* Portal do Cliente — público */}
      <Route path="/portal" element={<Portal />} />
      <Route path="/portal/consulta/:codigo" element={<PortalConsulta />} />
      <Route path="/portal/assinatura/:token" element={<PortalAssinatura />} />

      {/* Aceitar Convite Beta — público */}
      <Route path="/convite/:token" element={<AceitarConvite />} />

      {/* Platform Admin — shell separado para o dono da plataforma */}
      <Route path="/platform" element={<PlatformAdminLayout />}>
        <Route index element={<PlatformOverview />} />
        <Route path="funil" element={<PlatformFunil />} />
        <Route path="empresas" element={<PlatformEmpresas />} />
        <Route path="empresas/:empresaId" element={<PlatformEmpresaDetalhe />} />
        <Route path="seguranca" element={<PlatformSeguranca />} />
        <Route path="lgpd" element={<PlatformLGPD />} />
        <Route path="pedidos-lgpd" element={<PlatformPedidosLGPD />} />
        <Route path="operacao" element={<PlatformOperacao />} />
        <Route path="suporte" element={<PlatformSuporte />} />
        <Route path="creditos" element={<PlatformCreditos />} />
        <Route path="planos" element={<PlatformPlanos />} />
        <Route path="convites" element={<PlatformConvites />} />
        <Route path="inscricoes" element={<PlatformInscricoesBeta />} />
        <Route path="conta" element={<PlatformConta />} />
      </Route>

      {/* Sistema principal em /app */}
      <Route path="/app" element={<AppLayout />}>
        <Route index element={<DashboardEntry />} />
        <Route path="clientes" element={<Clientes />} />
        <Route path="clientes/:id" element={<ClienteDetalhe />} />
        <Route path="veiculos" element={<Veiculos />} />
        <Route path="processos" element={<Processos />} />
        <Route path="processos/novo" element={<ProcessoNovo />} />
        <Route path="processos/:id" element={<ProcessoDetalhe />} />
        <Route path="financeiro" element={<Financeiro />} />
        <Route path="orcamentos" element={<Orcamentos />} />
        <Route path="orcamentos/novo" element={<NovoOrcamento />} />
        <Route path="orcamentos/:id" element={<NovoOrcamento />} />
        <Route path="agendamentos" element={<Agendamentos />} />
        <Route path="documentos" element={<Documentos />} />
        <Route path="relatorios" element={<Relatorios />} />
        <Route path="configuracoes" element={<Configuracoes />} />
        <Route path="notificacoes" element={<CentralNotificacoes />} />
        <Route path="automacoes" element={<CentralAutomacoes />} />
        <Route path="transmissao-whatsapp" element={<TransmissaoWhatsApp />} />
        <Route path="campanhas" element={<CampanhasSazonais />} />
        <Route path="admin-saas" element={<Navigate to="/platform" replace />} />
        <Route path="portal" element={<CentralPortal />} />
        <Route path="minha-conta" element={<MinhaConta />} />
        <Route path="diagnostico-seguranca" element={<DiagnosticoSeguranca />} />
        <Route path="equipe" element={<Equipe />} />
      </Route>

      {/* Redirect legacy paths */}
      <Route path="/clientes" element={<Navigate to="/app/clientes" replace />} />
      <Route path="/veiculos" element={<Navigate to="/app/veiculos" replace />} />
      <Route path="/processos" element={<Navigate to="/app/processos" replace />} />
      <Route path="/financeiro" element={<Navigate to="/app/financeiro" replace />} />

      <Route path="*" element={<PageNotFound />} />
    </Routes>
  );
};

function App() {
  return (
    <AuthProvider>
      <QueryClientProvider client={queryClientInstance}>
        <Router>
          <AuthenticatedApp />
        </Router>
        <CookieBanner />
        <Toaster />
      </QueryClientProvider>
    </AuthProvider>
  );
}

export default App;