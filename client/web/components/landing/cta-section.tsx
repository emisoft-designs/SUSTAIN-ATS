"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ArrowRight, Download } from "lucide-react";
import { motion } from "framer-motion";
import { useInViewAnimate, usePlatformStats } from "@/hooks";
import { containerVariants12, itemVariants } from "@/lib/motion-variants";

export default function CTASection() {
  const { ref, controls } = useInViewAnimate();
  const { data: stats } = usePlatformStats({ polling: true });
  const totalCandidates = stats?.users?.total_candidates;

  return (
    <section
      ref={ref}
      className="relative py-16 sm:py-20 lg:py-28 px-4 sm:px-6 lg:px-8 gradient-sustain-blue-green overflow-hidden"
    >
      {/* Dark overlay */}
      <div className="absolute inset-0 bg-black/25 pointer-events-none" aria-hidden />

      {/* Subtle dot grid */}
      <div
        aria-hidden
        className="absolute inset-0 opacity-10 pointer-events-none"
        style={{
          backgroundImage: "radial-gradient(circle, white 1px, transparent 1px)",
          backgroundSize: "32px 32px",
        }}
      />

      <motion.div
        initial="hidden"
        animate={controls}
        variants={containerVariants12}
        className="relative z-10 max-w-3xl mx-auto text-center"
      >
        <motion.h2
          variants={itemVariants}
          className="text-3xl sm:text-4xl lg:text-5xl font-serif font-bold text-white mb-5 sm:mb-6 text-balance"
        >
          Ready to Begin Your Global Journey?
        </motion.h2>

        <motion.p
          variants={itemVariants}
          className="text-base sm:text-lg text-white/90 mb-8 sm:mb-10 leading-relaxed"
        >
          Join the{" "}
          {totalCandidates
            ? `${totalCandidates.toLocaleString()}+`
            : "1,000+"}{" "}
          Nigerian STEM professionals who have expressed interest in advancing their careers in
          Europe. Applications are open now for this EU-funded opportunity.
        </motion.p>

        <motion.div
          variants={itemVariants}
          className="flex flex-col sm:flex-row gap-3 sm:gap-4 justify-center items-center"
        >
          {/* Primary CTA */}
          <Link href="/sign-up" className="w-full sm:w-auto">
            <Button
              size="lg"
              className="w-full sm:w-auto bg-background text-foreground hover:bg-foreground/90 hover:text-background shadow-2xl gap-2"
            >
              Apply Now <ArrowRight className="w-5 h-5" />
            </Button>
          </Link>

          {/* Secondary CTA — wrapped in <a> so it navigates / triggers download correctly */}
          <a
            href="/downloads/sustain-info-pack.pdf"
            target="_blank"
            rel="noopener noreferrer"
            className="w-full sm:w-auto"
          >
            <Button
              size="lg"
              variant="outline"
              className="w-full sm:w-auto border-2 border-white bg-transparent text-white hover:bg-white/10 gap-2"
            >
              <Download className="w-4 h-4" />
              Download Info Pack
            </Button>
          </a>
        </motion.div>

        <motion.p
          variants={itemVariants}
          className="mt-8 text-xs sm:text-sm text-white/75"
        >
          Applications close when target placements are filled &middot; Fully funded by the European Union
        </motion.p>
      </motion.div>
    </section>
  );
}