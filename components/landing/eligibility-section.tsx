"use client";

import { Card } from "@/components/ui/card";
import { MapPin, Users, GraduationCap, Briefcase, ArrowRight } from "lucide-react";
import { motion } from "framer-motion";
import { useInViewAnimate } from "@/hooks";
import { Button } from "@/components/ui/button";
import Link from "next/link";

// Explicit icon-colour map — avoids dynamic class purging
const ICON_STYLES = {
  "text-sustain-primary":   "text-sustain-primary",
  "text-sustain-secondary": "text-sustain-secondary",
  "text-sustain-accent":    "text-sustain-accent",
} as const;

const criteria = [
  { icon: MapPin,       title: "Residency",   requirement: "Must be a current resident of Nigeria",                              color: "text-sustain-primary"   as const },
  { icon: Users,        title: "Age Range",   requirement: "Between 18 and 34 years old",                                        color: "text-sustain-secondary" as const },
  { icon: GraduationCap,title: "Education",   requirement: "Holds a STEM degree or equivalent qualification",                   color: "text-sustain-accent"    as const },
  { icon: Briefcase,    title: "Experience",  requirement: "Minimum 2 years of relevant work experience in a STEM field",       color: "text-sustain-primary"   as const },
];

const containerVariants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.1 } },
};
const itemVariants = {
  hidden:  { opacity: 0, y: 24 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.45, ease: "easeOut" } },
};

export default function EligibilitySection() {
  const { ref, controls } = useInViewAnimate();

  return (
    <section
      id="eligibility"
      ref={ref}
      className="py-16 sm:py-20 px-4 sm:px-6 lg:px-8 bg-card/50"
    >
      <motion.div
        initial="hidden"
        animate={controls}
        variants={containerVariants}
        className="max-w-5xl mx-auto"
      >
        {/* Header */}
        <motion.div variants={itemVariants} className="text-center mb-12 sm:mb-16">
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-serif font-bold text-foreground mb-4 text-balance">
            Eligibility Requirements
          </h2>
          <p className="text-base sm:text-lg text-muted-foreground max-w-2xl mx-auto">
            Who can apply for the SUSTAIN programme?
          </p>
        </motion.div>

        {/* Criteria cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6 mb-10 sm:mb-12">
          {criteria.map((item, i) => (
            <motion.div key={i} variants={itemVariants} transition={{ delay: i * 0.08 }}>
              <Card className="p-5 sm:p-6 h-full border-border hover:border-sustain-primary/50 transition-all duration-300 hover:shadow-lg group">
                <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-lg bg-sustain-primary/10 flex items-center justify-center mb-4 group-hover:bg-sustain-primary/20 transition-colors">
                  <item.icon className={`w-5 h-5 sm:w-6 sm:h-6 ${ICON_STYLES[item.color]}`} />
                </div>
                <h3 className="font-serif font-bold text-foreground mb-2 text-base sm:text-lg">{item.title}</h3>
                <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">{item.requirement}</p>
              </Card>
            </motion.div>
          ))}
        </div>

        {/* CTA banner */}
        <motion.div
          variants={itemVariants}
          className="bg-background rounded-xl border border-border p-6 sm:p-8 text-center"
        >
          <p className="text-muted-foreground mb-5 sm:mb-6 text-sm sm:text-base">
            Meeting these criteria? Take the first step toward your European career today.
          </p>
          <Link href="/sign-up" className="block sm:inline-block">
            <Button size="lg" className="w-full sm:w-auto gap-2 shadow-md">
              Check Your Eligibility <ArrowRight className="w-5 h-5" />
            </Button>
          </Link>
        </motion.div>
      </motion.div>
    </section>
  );
}
