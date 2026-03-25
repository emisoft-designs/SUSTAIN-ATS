// client/app/(auth)/layout.tsx

'use client';

import { useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { Shield, ArrowLeft, Home, Globe } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/use-auth';

const programStats = [
  { value: '240+', label: 'Placements' },
  { value: '2027', label: 'Target Year' },
  { value: '6',    label: 'STEM Sectors' },
];

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { isAuthenticated, isLoading } = useAuth();

  // Redirect authenticated users to their dashboard — they have no business
  // on sign-in or sign-up pages.
  useEffect(() => {
    if (!isLoading && isAuthenticated) {
      router.replace('/dashboard');
    }
  }, [isAuthenticated, isLoading, router]);

  // While the session is resolving (or redirect is in-flight) render a
  // centred spinner so the auth form never flashes to an authenticated user.
  if (isLoading || isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" aria-label="Redirecting…" />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex">

      {/* ── Left: SUSTAIN Brand Panel ───────────────────────────────────── */}
      <div className="hidden lg:flex lg:w-[52%] xl:w-1/2 relative overflow-hidden">

        {/* Background: project image + gradient overlay */}
        <div className="absolute inset-0">
          <Image
            src="/seefar-project-image.png"
            alt="SUSTAIN Programme — bridging STEM talent from Africa to Europe"
            fill
            className="object-cover object-center"
            priority
          />
          {/* Dark gradient: deep blue over the image */}
          <div className="absolute inset-0 bg-gradient-to-br from-primary/92 via-primary/80 to-sustain-green/65" />
          {/* Subtle texture dots */}
          <div className="absolute inset-0 opacity-10"
            style={{ backgroundImage: 'radial-gradient(circle, white 1px, transparent 1px)', backgroundSize: '28px 28px' }}
          />
        </div>

        {/* Content */}
        <div className="relative z-10 flex flex-col justify-between p-10 xl:p-12 text-white w-full">

          {/* ── Top: Logos ── */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl overflow-hidden bg-white/10 backdrop-blur-sm p-1.5 flex items-center justify-center border border-white/20">
                <Image src="/sustain.png" alt="SUSTAIN" width={38} height={38} className="object-contain" />
              </div>
              <div>
                <p className="text-base font-bold tracking-tight leading-tight">SUSTAIN</p>
                <p className="text-white/55 text-xs leading-tight">Scaling Up STEM Talent</p>
              </div>
            </div>
            <div className="w-11 h-11 rounded-lg overflow-hidden bg-white/90 p-1.5 flex items-center justify-center shadow-lg">
              <Image src="/seefar-logo.png" alt="Seefar Foundation" width={30} height={30} className="object-contain" />
            </div>
          </div>

          {/* ── EU Badge ── */}
          <motion.div
            initial={{ opacity: 0, x: -16 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.05, duration: 0.4 }}
            className="flex items-center gap-2 px-3 py-2 rounded-full bg-white/10 backdrop-blur-sm border border-white/20 w-fit"
          >
            <Shield className="w-3.5 h-3.5 text-sustain-amber flex-shrink-0" />
            <span className="text-xs text-white/80 leading-none">
              EU-Funded Initiative · Migration Partnership Facility
            </span>
          </motion.div>

          {/* ── Centre hero ── */}
          <div>
            <motion.div
              initial={{ opacity: 0, y: 28 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.12, duration: 0.5 }}
            >
              <h1 className="text-4xl xl:text-[2.75rem] font-bold leading-tight mb-4">
                Scaling Up STEM Talent
                <span className="block text-sustain-amber mt-1">
                  from Africa to Europe
                </span>
              </h1>
              <p className="text-white/68 text-[0.95rem] leading-relaxed max-w-sm">
                Connecting Nigerian STEM professionals with sustainable career
                opportunities in Germany and Ireland through a fully legal,
                EU-backed migration pathway.
              </p>
            </motion.div>

            {/* Stats */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.28, duration: 0.45 }}
              className="mt-8 grid grid-cols-3 gap-3"
            >
              {programStats.map((stat) => (
                <div
                  key={stat.label}
                  className="bg-white/10 backdrop-blur-sm rounded-xl p-4 border border-white/15"
                >
                  <p className="text-2xl font-bold text-white">{stat.value}</p>
                  <p className="text-white/50 text-xs mt-0.5">{stat.label}</p>
                </div>
              ))}
            </motion.div>
          </div>

          {/* ── Attribution ── */}
          <div className="flex items-start gap-2 text-white/35 text-xs leading-relaxed">
            <Globe className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
            <span>
              Co-funded by the European Union through ICMPD&apos;s Migration Partnership Facility.
              Implemented by Seefar Foundation. &copy; 2024–2027 SUSTAIN.
            </span>
          </div>
        </div>
      </div>

      {/* ── Right: Form Panel ───────────────────────────────────────────── */}
      <div className="flex-1 flex flex-col bg-background min-h-screen">

        {/* Nav bar */}
        <div className="flex items-center justify-between px-6 py-3.5 border-b border-border bg-background/80 backdrop-blur-sm">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => router.back()}
            className="gap-1.5 text-muted-foreground hover:text-foreground -ml-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back
          </Button>
          <Link href="/">
            <Button variant="outline" size="sm" className="gap-1.5">
              <Home className="w-3.5 h-3.5" />
              Home
            </Button>
          </Link>
        </div>

        {/* Form content */}
        <div className="flex-1 flex items-center justify-center px-6 py-10 sm:px-8">
          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.28 }}
            className="w-full max-w-md"
          >
            {/* Mobile logo — only visible below lg */}
            <div className="flex items-center gap-3 mb-8 lg:hidden">
              <div className="w-10 h-10 rounded-xl overflow-hidden bg-primary/10 p-1.5 flex items-center justify-center border border-border">
                <Image src="/sustain.png" alt="SUSTAIN" width={28} height={28} className="object-contain" />
              </div>
              <div>
                <p className="text-base font-bold leading-tight">SUSTAIN</p>
                <p className="text-xs text-muted-foreground leading-tight">Powered by Seefar</p>
              </div>
            </div>

            {children}
          </motion.div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-border text-center">
          <p className="text-xs text-muted-foreground">
            &copy; 2024–2027 SUSTAIN. Implemented by Seefar Foundation.
            Co-funded by the European Union.
          </p>
        </div>
      </div>
    </div>
  );
}
