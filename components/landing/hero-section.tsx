"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { motion } from "framer-motion";
import { ArrowRight, Shield, CheckCircle } from "lucide-react";
import { useInViewAnimate, usePlatformStats } from "@/hooks";

const containerVariants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.12 } },
};

const itemVariants = {
  hidden:   { opacity: 0, y: 24 },
  visible:  { opacity: 1, y: 0, transition: { duration: 0.5, ease: [0.25, 0.46, 0.45, 0.94] } },
};

export default function HeroSection() {
  const { ref, controls } = useInViewAnimate();
  const { data: stats } = usePlatformStats({ polling: true });

  return (
    <section
      ref={ref}
      className="relative pt-24 sm:pt-32 pb-20 sm:pb-28 text-center px-4 sm:px-6 lg:px-8 overflow-hidden"
    >
      {/* Background blobs — clipped by overflow-hidden on the section */}
      <div
        aria-hidden
        className="absolute top-16 left-1/4 w-64 sm:w-96 h-64 sm:h-96 bg-sustain-primary/10 rounded-full blur-3xl animate-pulse -z-10 pointer-events-none"
      />
      <div
        aria-hidden
        className="absolute bottom-10 right-1/4 w-72 sm:w-[500px] h-72 sm:h-[500px] bg-sustain-secondary/10 rounded-full blur-3xl animate-pulse -z-10 pointer-events-none"
        style={{ animationDelay: "1s" }}
      />
      <div
        aria-hidden
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-64 sm:w-[600px] h-64 sm:h-[600px] bg-sustain-accent/5 rounded-full blur-3xl -z-10 pointer-events-none"
      />

      <motion.div
        className="max-w-5xl mx-auto"
        initial="hidden"
        animate={controls}
        variants={containerVariants}
      >
        {/* EU Badge */}
        <motion.div variants={itemVariants} className="flex justify-center mb-6">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-sustain-primary/10 border border-sustain-primary/20">
            <Shield className="w-4 h-4 text-sustain-primary flex-shrink-0" />
            <span className="text-sm text-sustain-primary font-medium">EU-Funded Initiative</span>
          </div>
        </motion.div>

        {/* Headline */}
        <motion.h1
          variants={itemVariants}
          className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-serif font-bold mb-6 text-foreground text-balance leading-tight"
        >
          Scaling Up STEM Talent
          <span className="block gradient-sustain text-transparent bg-clip-text mt-1 sm:mt-2">
            from Africa to Europe
          </span>
        </motion.h1>

        {/* Subheading */}
        <motion.p
          variants={itemVariants}
          className="text-base sm:text-lg text-muted-foreground mb-8 max-w-2xl mx-auto leading-relaxed"
        >
          A pioneering EU-funded initiative connecting Nigerian STEM professionals
          with sustainable career opportunities in Germany and Ireland.
        </motion.p>

        {/* Mini stats bar */}
        <motion.div
          variants={itemVariants}
          className="grid grid-cols-3 gap-2 sm:gap-4 max-w-sm sm:max-w-2xl mx-auto mb-10 sm:mb-12"
        >
          <div className="text-center py-2">
            <div className="text-2xl sm:text-3xl font-serif font-bold text-sustain-primary">
              {stats?.applications?.hired_total != null
                ? `${stats.applications.hired_total}+`
                : "240+"}
            </div>
            <div className="text-[11px] sm:text-xs text-muted-foreground mt-0.5">Placements</div>
          </div>
          <div className="text-center border-x border-border py-2">
            <div className="text-2xl sm:text-3xl font-serif font-bold text-sustain-secondary">2027</div>
            <div className="text-[11px] sm:text-xs text-muted-foreground mt-0.5">Target Year</div>
          </div>
          <div className="text-center py-2">
            <div className="text-2xl sm:text-3xl font-serif font-bold text-sustain-accent">
              {stats?.jobs?.active_jobs ?? 3}
            </div>
            <div className="text-[11px] sm:text-xs text-muted-foreground mt-0.5">
              Active Job{(stats?.jobs?.active_jobs ?? 3) !== 1 ? "s" : ""}
            </div>
          </div>
        </motion.div>

        {/* CTAs */}
        <motion.div
          variants={itemVariants}
          className="flex flex-col sm:flex-row gap-3 sm:gap-4 justify-center items-center"
        >
          <Link href="/sign-up" className="w-full sm:w-auto">
            <Button size="lg" className="w-full sm:w-auto gap-2 shadow-lg">
              Apply Now <ArrowRight className="w-5 h-5" />
            </Button>
          </Link>
          <Link href="#about" className="w-full sm:w-auto">
            <Button size="lg" variant="outline" className="w-full sm:w-auto">
              Learn More
            </Button>
          </Link>
        </motion.div>

        {/* Trust indicators */}
        <motion.div
          variants={itemVariants}
          className="mt-10 sm:mt-12 flex flex-wrap items-center justify-center gap-4 sm:gap-6 text-sm text-muted-foreground"
        >
          {[
            "100% Legal Migration",
            stats?.applications?.total_applications
              ? `${stats.applications.total_applications.toLocaleString()}+ Applications`
              : "1,000+ Applications",
            "Professional Training",
          ].map((item) => (
            <div key={item} className="flex items-center gap-2">
              <CheckCircle className="w-4 h-4 text-sustain-primary flex-shrink-0" />
              <span>{item}</span>
            </div>
          ))}
        </motion.div>
      </motion.div>
    </section>
  );
}
