"use client";

import Image from "next/image";
import Link from "next/link";
import { Shield } from "lucide-react";

export default function Footer() {
  return (
    <footer className="border-t border-border py-16 px-4 sm:px-6 lg:px-8 bg-card">
      <div className="max-w-7xl mx-auto">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-12 mb-12">

          {/* Brand column */}
          <div className="lg:col-span-1">
            <div className="flex items-center gap-3 mb-5">
              <div className="w-12 h-12 rounded-xl overflow-hidden flex-shrink-0 shadow-sm border border-border">
                <Image
                  src="/sustain.png"
                  alt="SUSTAIN"
                  width={48}
                  height={48}
                  className="object-contain w-full h-full"
                />
              </div>
              <div>
                <p className="text-base font-bold text-foreground leading-tight">SUSTAIN</p>
                <p className="text-xs text-muted-foreground leading-tight">Powered by Seefar</p>
              </div>
            </div>

            <p className="text-sm text-muted-foreground mb-5 leading-relaxed">
              Scaling Up STEM Talent from Africa in Europe. An EU-funded initiative
              by Seefar Foundation connecting Nigerian professionals with European
              career opportunities.
            </p>

            {/* Seefar logo + EU badge */}
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg overflow-hidden bg-white border border-border p-1 flex items-center justify-center shadow-sm">
                <Image
                  src="/seefar-logo.png"
                  alt="Seefar Foundation"
                  width={28}
                  height={28}
                  className="object-contain"
                />
              </div>
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Shield className="w-3.5 h-3.5 flex-shrink-0" />
                <span>EU Migration Partnership Facility</span>
              </div>
            </div>
          </div>

          {/* Programme links */}
          <div>
            <h4 className="font-semibold text-foreground mb-4 text-sm uppercase tracking-wider">Programme</h4>
            <ul className="space-y-3 text-sm">
              {[
                { href: "#about",        label: "About SUSTAIN" },
                { href: "#how-it-works", label: "How It Works" },
                { href: "#impact",       label: "Impact" },
                { href: "#eligibility",  label: "Eligibility" },
              ].map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="text-muted-foreground hover:text-sustain-primary transition-colors"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* For Users */}
          <div>
            <h4 className="font-semibold text-foreground mb-4 text-sm uppercase tracking-wider">For Users</h4>
            <ul className="space-y-3 text-sm">
              {[
                { href: "/sign-up/candidate", label: "Candidate Portal" },
                { href: "/sign-up/recruiter", label: "Employer Portal" },
                { href: "/jobs",              label: "Browse Jobs" },
                { href: "/sign-up",           label: "Sign Up" },
              ].map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="text-muted-foreground hover:text-sustain-primary transition-colors"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Contact */}
          <div>
            <h4 className="font-semibold text-foreground mb-4 text-sm uppercase tracking-wider">Contact</h4>
            <ul className="space-y-3 text-sm">
              <li className="text-muted-foreground">support@sustaineu.org</li>
              <li className="text-muted-foreground">Abuja, Nigeria</li>
              <li className="text-muted-foreground">Brussels, Belgium</li>
              <li>
                <a
                  href="https://www.linkedin.com/company/sustain-scaling-up-stem-talent-from-africa-in-europe"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sustain-primary hover:text-sustain-primary/80 transition-colors"
                >
                  Follow on LinkedIn
                </a>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="border-t border-border pt-8">
          <div className="flex flex-col md:flex-row justify-between items-center gap-4">
            <p className="text-xs text-muted-foreground text-center md:text-left">
              &copy; 2024–2027 SUSTAIN. Implemented by Seefar Foundation. Co-funded by the European
              Union through ICMPD&apos;s Migration Partnership Facility.
            </p>
            <div className="flex items-center gap-6 text-xs text-muted-foreground">
              <a href="#" className="hover:text-foreground transition-colors">Privacy Policy</a>
              <a href="#" className="hover:text-foreground transition-colors">Terms of Use</a>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
