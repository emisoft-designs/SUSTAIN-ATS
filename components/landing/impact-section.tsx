"use client";

import { motion } from "framer-motion";
import { TrendingUp, CheckCircle, Shield, Briefcase, Users, MapPin, Globe } from "lucide-react";
import { Card } from "@/components/ui/card";
import { usePlatformStats, useInViewAnimate } from "@/hooks";

// Explicit class maps — avoids Tailwind purging dynamic string interpolations
const TRIPLE_STYLES = {
  "sustain-primary":   { bg: "bg-sustain-primary/20",   text: "text-sustain-primary"   },
  "sustain-secondary": { bg: "bg-sustain-secondary/20", text: "text-sustain-secondary" },
  "sustain-accent":    { bg: "bg-sustain-accent/20",    text: "text-sustain-accent"    },
} as const;

type TripleColorKey = keyof typeof TRIPLE_STYLES;

const tripleWin = [
  {
    icon: Globe,
    title: "For Europe",
    desc: "Access to skilled STEM professionals addressing the 2 million worker shortage in EU science and engineering sectors",
    color: "sustain-primary" as TripleColorKey,
  },
  {
    icon: MapPin,
    title: "For Nigeria",
    desc: "Knowledge transfer, increased remittances, stronger diaspora networks, and enhanced trade connections",
    color: "sustain-secondary" as TripleColorKey,
  },
  {
    icon: Users,
    title: "For Participants",
    desc: "International career advancement, skills development, valuable experience, and potential to drive inclusive growth",
    color: "sustain-accent" as TripleColorKey,
  },
];

const containerVariants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.1 } },
};
const itemVariants = {
  hidden:  { opacity: 0, y: 24 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease: "easeOut" } },
};

export default function ImpactSection() {
  const { ref, controls } = useInViewAnimate();
  const { data: stats } = usePlatformStats({ polling: true });

  const metrics = [
    {
      metric: stats?.applications?.total_applications
        ? `${stats.applications.total_applications.toLocaleString()}+`
        : "1,000+",
      label: "Applications Received",
      icon: TrendingUp,
    },
    {
      metric: stats?.users?.total_candidates
        ? `${stats.users.total_candidates.toLocaleString()}+`
        : "500+",
      label: "Candidates Registered",
      icon: CheckCircle,
    },
    {
      metric: stats?.applications?.hired_total
        ? `${stats.applications.hired_total}+`
        : "240+",
      label: "Target Placements",
      icon: Briefcase,
    },
    { metric: "100%", label: "Legal Migration", icon: Shield },
  ];

  return (
    <section
      id="impact"
      ref={ref}
      className="py-16 sm:py-20 lg:py-28 px-4 sm:px-6 lg:px-8"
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
            Impact & Reach
          </h2>
          <p className="text-base sm:text-lg text-muted-foreground max-w-2xl mx-auto">
            Creating mutual benefits across continents
          </p>
        </motion.div>

        {/* Metric cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 mb-12 sm:mb-16">
          {metrics.map((item, i) => {
            const Icon = item.icon;
            return (
              <motion.div key={i} variants={itemVariants} transition={{ delay: i * 0.08 }}>
                <Card className="p-5 sm:p-8 border-border text-center h-full hover:border-sustain-primary/50 transition-all duration-300 hover:shadow-xl group cursor-default">
                  <Icon className="w-8 h-8 sm:w-10 sm:h-10 text-sustain-primary mx-auto mb-3 sm:mb-4 group-hover:scale-110 transition-transform duration-300" />
                  <p className="text-2xl sm:text-4xl font-serif font-bold text-foreground mb-1 sm:mb-2">
                    {item.metric}
                  </p>
                  <p className="text-xs sm:text-sm text-muted-foreground">{item.label}</p>
                </Card>
              </motion.div>
            );
          })}
        </div>

        {/* Triple Win Partnership */}
        <motion.div
          variants={itemVariants}
          className="bg-card rounded-2xl p-6 sm:p-8 lg:p-12 border border-sustain-primary/20"
        >
          <h3 className="text-xl sm:text-2xl lg:text-3xl font-serif font-bold text-foreground mb-8 text-center">
            A Triple-Win Partnership
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-8">
            {tripleWin.map((item, i) => {
              const styles = TRIPLE_STYLES[item.color];
              return (
                <motion.div
                  key={i}
                  variants={itemVariants}
                  transition={{ delay: i * 0.1 }}
                  className="text-center"
                >
                  <div className={`w-14 h-14 sm:w-16 sm:h-16 rounded-full ${styles.bg} flex items-center justify-center mx-auto mb-4`}>
                    <item.icon className={`w-7 h-7 sm:w-8 sm:h-8 ${styles.text}`} />
                  </div>
                  <h4 className="font-serif font-bold text-foreground mb-2">{item.title}</h4>
                  <p className="text-sm text-muted-foreground leading-relaxed">{item.desc}</p>
                </motion.div>
              );
            })}
          </div>
        </motion.div>
      </motion.div>
    </section>
  );
}
