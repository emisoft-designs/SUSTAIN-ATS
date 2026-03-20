'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Home, ArrowRight } from 'lucide-react';
import Navbar from '@/components/landing/navbar';
import Footer from '@/components/landing/footer';

export default function NotFound() {
  const router = useRouter();

  const helpfulLinks = [
    {
      label: 'Apply to SUSTAIN',
      description: 'Begin your application as a Nigerian STEM professional',
      href: '/sign-up/candidate',
    },
    {
      label: 'About SUSTAIN',
      description: 'Learn about the programme and its impact',
      href: '/#about',
    },
    {
      label: 'For Employers',
      description: 'Access qualified Nigerian STEM talent',
      href: '/sign-up/recruiter',
    },
    {
      label: 'Contact the Team',
      description: 'Reach the SUSTAIN support team',
      href: '/#contact',
    },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-background">
      {/* ✅ Global Navbar */}
      <Navbar />

      <main className="flex-1 flex items-center justify-center px-6 py-20">
        <div className="max-w-2xl w-full text-center">

          {/* 404 */}
          <h1 className="text-[120px] sm:text-[160px] font-black tracking-tight text-primary">
            404
          </h1>

          {/* Title */}
          <h2 className="text-2xl sm:text-3xl font-semibold text-foreground mt-4">
            Page not found
          </h2>

          {/* Description (Aligned with SUSTAIN tone) */}
          <p className="mt-4 text-muted-foreground text-sm sm:text-base leading-relaxed">
            The page you are trying to access does not exist or may have been moved.
            SUSTAIN provides structured pathways for skilled professionals — let’s help
            you find the right one.
          </p>

          {/* Actions */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 mt-8">
            <button
              onClick={() => router.back()}
              className="flex items-center gap-2 px-5 py-2.5 rounded-lg border border-border text-sm font-medium hover:bg-muted transition"
            >
              <ArrowLeft className="h-4 w-4" />
              Go back
            </button>

            <Link
              href="/"
              className="flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-medium text-primary-foreground bg-primary hover:opacity-90 transition"
            >
              <Home className="h-4 w-4" />
              Return home
            </Link>
          </div>

          {/* Helpful links */}
          <div className="mt-12 grid grid-cols-1 sm:grid-cols-2 gap-4 text-left">
            {helpfulLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="p-4 rounded-xl border border-border bg-card hover:shadow-sm transition"
              >
                <div className="flex items-center justify-between">
                  <span className="font-medium text-sm text-foreground">
                    {link.label}
                  </span>
                  <ArrowRight className="h-4 w-4 text-muted-foreground" />
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  {link.description}
                </p>
              </Link>
            ))}
          </div>

          {/* Institutional note */}
          <p className="mt-12 text-xs text-muted-foreground leading-relaxed">
            SUSTAIN is implemented by Seefar Foundation and co-funded by the European Union
            through the Migration Partnership Facility, supporting sustainable talent mobility
            between Nigeria and Europe.
          </p>
        </div>
      </main>

      {/* ✅ Global Footer */}
      <Footer />
    </div>
  );
}