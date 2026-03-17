"use client";

import { motion } from "framer-motion";
import { useInViewAnimate } from "@/hooks";
import { ArrowRight, Briefcase, CheckCircle, Globe, GraduationCap, Heart, Shield, Target } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import Link from "next/link";

// Explicit class maps — dynamic string interpolation is not safe with Tailwind's class scanner
const FEATURE_STYLES = {
  "sustain-primary":   { bg: "bg-sustain-primary/20",   text: "text-sustain-primary"   },
  "sustain-secondary": { bg: "bg-sustain-secondary/20", text: "text-sustain-secondary" },
  "sustain-accent":    { bg: "bg-sustain-accent/20",    text: "text-sustain-accent"    },
} as const;

type ColorKey = keyof typeof FEATURE_STYLES;

const features = [
  { icon: Globe,        title: "Global Reach",       desc: "Nigeria, Germany, Ireland & expanding across EU Talent Partnership countries",        color: "sustain-primary"   as ColorKey },
  { icon: GraduationCap,title: "Training Excellence",desc: "Comprehensive pre-departure training via Seefar Academy LMS platform",               color: "sustain-secondary" as ColorKey },
  { icon: Briefcase,    title: "Career Matching",    desc: "Talent Management Agencies facilitate employer matching in EU",                       color: "sustain-accent"    as ColorKey },
  { icon: Shield,       title: "Legal & Ethical",    desc: "100% legal migration pathways with 1+ year employment contracts",                     color: "sustain-primary"   as ColorKey },
];

const STAT_STYLES = {
  "sustain-primary":   "text-sustain-primary",
  "sustain-secondary": "text-sustain-secondary",
  "sustain-accent":    "text-sustain-accent",
} as const;

const seefar_stats = [
  { value: "35+",  label: "Countries Served",       color: "sustain-primary"   as ColorKey },
  { value: "100+", label: "Projects Delivered",     color: "sustain-secondary" as ColorKey },
  { value: "25+",  label: "Nationalities in Team",  color: "sustain-accent"    as ColorKey },
  { value: "10+",  label: "Years Experience",       color: "sustain-primary"   as ColorKey },
];

const containerVariants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.1 } },
};
const itemVariants = {
  hidden:  { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease: "easeOut" } },
};

export default function AboutSection() {
  const { ref, controls } = useInViewAnimate();

  return (
    <section
      id="about"
      ref={ref}
      className="py-16 sm:py-20 lg:py-28 px-4 sm:px-6 lg:px-8 border-t border-border bg-card/50"
    >
      <motion.div
        initial="hidden"
        animate={controls}
        variants={containerVariants}
        className="max-w-7xl mx-auto"
      >
        {/* Header */}
        <motion.div variants={itemVariants} className="text-center mb-12 sm:mb-16">
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-serif font-bold text-foreground mb-4 text-balance">
            What is SUSTAIN?
          </h2>
          <p className="text-base sm:text-lg text-muted-foreground max-w-2xl mx-auto">
            Scaling Up STEM Talent from Africa in Europe
          </p>
        </motion.div>

        {/* Mission / Vision + Feature Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-16 items-start mb-12 sm:mb-16">
          {/* Left */}
          <motion.div variants={itemVariants} className="space-y-6 sm:space-y-8">
            <div className="flex items-start gap-4">
              <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-lg bg-sustain-primary/20 flex items-center justify-center flex-shrink-0 mt-0.5">
                <Target className="w-5 h-5 sm:w-6 sm:h-6 text-sustain-primary" />
              </div>
              <div>
                <h3 className="text-xl sm:text-2xl font-serif font-bold text-foreground mb-2">Our Mission</h3>
                <p className="text-muted-foreground leading-relaxed text-sm sm:text-base">
                  To establish a replicable model for skilled migration between Nigeria and the EU,
                  equipping young Nigerian STEM graduates with training, cultural preparation, and
                  employment placement into Germany and Ireland, supporting long-term integration and
                  professional success.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-4">
              <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-lg bg-sustain-secondary/20 flex items-center justify-center flex-shrink-0 mt-0.5">
                <Globe className="w-5 h-5 sm:w-6 sm:h-6 text-sustain-secondary" />
              </div>
              <div>
                <h3 className="text-xl sm:text-2xl font-serif font-bold text-foreground mb-2">Our Vision</h3>
                <p className="text-muted-foreground leading-relaxed text-sm sm:text-base">
                  Building ethical, legal, and sustainable pathways for Nigeria&apos;s skilled STEM
                  workforce to thrive in global markets while contributing back home through knowledge
                  transfer, remittances, and stronger transcontinental partnerships.
                </p>
              </div>
            </div>

            <div className="pt-2">
              <Link href="/sign-up">
                <Button
                  size="lg"
                  variant="outline"
                  className="w-full sm:w-auto border-sustain-secondary text-sustain-secondary hover:bg-sustain-secondary/10 gap-2"
                >
                  Explore Opportunities <ArrowRight className="w-4 h-4" />
                </Button>
              </Link>
            </div>
          </motion.div>

          {/* Right: Feature Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {features.map((item, i) => {
              const styles = FEATURE_STYLES[item.color];
              return (
                <motion.div
                  key={i}
                  variants={itemVariants}
                  transition={{ delay: i * 0.08 }}
                >
                  <Card className="p-5 sm:p-6 h-full border-border hover:border-sustain-primary/50 transition-all duration-300 hover:shadow-lg">
                    <div className={`w-11 h-11 sm:w-12 sm:h-12 rounded-lg ${styles.bg} flex items-center justify-center mb-4`}>
                      <item.icon className={`w-5 h-5 sm:w-6 sm:h-6 ${styles.text}`} />
                    </div>
                    <h4 className="font-serif font-bold text-foreground mb-2 text-sm sm:text-base">{item.title}</h4>
                    <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">{item.desc}</p>
                  </Card>
                </motion.div>
              );
            })}
          </div>
        </div>

        {/* About Seefar */}
        <motion.div
          variants={itemVariants}
          className="bg-background rounded-2xl border border-border p-6 sm:p-8 lg:p-12"
        >
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-sustain-accent/10 border border-sustain-accent/20 mb-4">
                <Heart className="w-3 h-3 text-sustain-accent" />
                <span className="text-xs font-medium text-sustain-accent">Implemented By</span>
              </div>
              <h3 className="text-2xl sm:text-3xl font-serif font-bold text-foreground mb-4">
                Seefar Foundation
              </h3>
              <p className="text-muted-foreground leading-relaxed mb-6 text-sm sm:text-base">
                Seefar is a social enterprise with a mission to transform the lives of vulnerable
                people. For over 10 years, we&apos;ve been delivering impactful migration,
                reintegration, and social inclusion programs across 35+ countries, combining
                technology, psychology, and behaviour change to build better futures.
              </p>
              <div className="space-y-3">
                {[
                  "10+ years working on migration in Nigeria",
                  "Expertise in strategic communications & counselling",
                  "Partners with EU, UK, Netherlands, and Germany",
                ].map((text, i) => (
                  <div key={i} className="flex items-start gap-3">
                    <CheckCircle className="w-4 h-4 sm:w-5 sm:h-5 text-sustain-primary flex-shrink-0 mt-0.5" />
                    <span className="text-xs sm:text-sm text-muted-foreground">{text}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:gap-4">
              {seefar_stats.map((stat, i) => (
                <div key={i} className="bg-card rounded-xl p-4 sm:p-6 border border-border text-center">
                  <div className={`text-2xl sm:text-3xl font-serif font-bold mb-1 sm:mb-2 ${STAT_STYLES[stat.color]}`}>
                    {stat.value}
                  </div>
                  <div className="text-xs sm:text-sm text-muted-foreground">{stat.label}</div>
                </div>
              ))}
            </div>
          </div>
        </motion.div>
      </motion.div>
    </section>
  );
}
