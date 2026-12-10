import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/lib/AuthContext';
import LandingNavbar from '@/components/landing/LandingNavbar';
import HeroSection from '@/components/landing/HeroSection';
import FeaturesSection from '@/components/landing/FeaturesSection';
import HowItWorksSection from '@/components/landing/HowItWorksSection';
import TestimonialsSection from '@/components/landing/TestimonialsSection';
import DepoimentosSection from '@/components/landing/DepoimentosSection';
import FaqSection from '@/components/landing/FaqSection';
import PricingSection from '@/components/landing/PricingSection';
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
      <PricingSection />
      <TestimonialsSection />
      <DepoimentosSection />
      <FaqSection />
      <BetaSignupSection />
      <CtaSection />
      <LandingFooter />
    </div>
  );
}