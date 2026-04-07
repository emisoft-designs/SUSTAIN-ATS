"use client";

import Navbar from "@/components/landing/navbar";
import HeroSection from "@/components/landing/hero-section";
import StatsSection from "@/components/landing/stats-section";
import AboutSection from "@/components/landing/about-section";
import EligibilitySection from "@/components/landing/eligibility-section";
import HowItWorksSection from "@/components/landing/how-it-works-section";
import ImpactSection from "@/components/landing/impact-section";
import WhyItMattersSection from "@/components/landing/why-it-matters-section";
import CTASection from "@/components/landing/cta-section";
import Footer from "@/components/landing/footer";

export default function HomePage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <Navbar />
      <HeroSection />
      <StatsSection />
      <AboutSection />
      <EligibilitySection />
      <HowItWorksSection />
      <ImpactSection />
      <WhyItMattersSection />
      <CTASection />
      <Footer />
    </div>
  );
}
