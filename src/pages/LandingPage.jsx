import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/lib/AuthContext';
import LandingNavbar from '@/components/landing/LandingNavbar';
import HeroSection from '@/components/landing/HeroSection';
import FeaturesSection from '@/components/landing/FeaturesSection';
import HowItWorksSection from '@/components/landing/HowItWorksSection';
import TestimonialsSection from '@/components/landing/TestimonialsSection';
import FaqSection from '@/components/landing/FaqSection';
import BetaSignupSection from '@/components/landing/BetaSignupSection';
import CtaSection from '@/components/landing/CtaSection';
import LandingFooter from '@/components/landing/LandingFooter';

export default function LandingPage() {
  const { isAuthenticated, isLoadingAuth, isLoadingPublicSettings } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!isLoadingAuth && !isLoadingPublicSettings && isAuthenticated) {
      navigate('/app');
    }
  }, [isAuthenticated, isLoadingAuth, isLoadingPublicSettings, navigate]);

  return (
    <div className="min-h-screen bg-[#050d1a] text-white scroll-smooth">
      <LandingNavbar />
      <HeroSection />
      <FeaturesSection />
      <HowItWorksSection />
      {/* PricingSection oculto durante a fase Beta — reativar quando os planos comerciais forem definidos */}
      <TestimonialsSection />
      <FaqSection />
      <BetaSignupSection />
      <CtaSection />
      <LandingFooter />
    </div>
  );
}