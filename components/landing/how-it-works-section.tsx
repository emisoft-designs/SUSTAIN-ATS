"use client";

import { motion } from "framer-motion";
import { useInViewAnimate } from "@/hooks";
import { Users, CheckCircle, GraduationCap, Briefcase, Globe } from "lucide-react";

const steps = [
  { step: 1, title: "Register", desc: "Submit your online application and express interest", icon: Users,         detail: "Self-register and meet minimum criteria for STEM professionals aged 18–34" },
  { step: 2, title: "Screen",   desc: "Automated screening & document verification",         icon: CheckCircle,   detail: "Qualifications, CVs, and employment history authentication" },
  { step: 3, title: "Train",    desc: "Pre-departure training & cultural orientation",        icon: GraduationCap, detail: "Soft skills, language assessment, and Seefar Academy LMS modules" },
  { step: 4, title: "Match",    desc: "Employer matching via Talent Management Agencies",    icon: Briefcase,     detail: "Connect with STEM employers in Germany and Ireland" },
  { step: 5, title: "Deploy",   desc: "Placement with ongoing integration support",          icon: Globe,         detail: "1+ year employment contracts with continuous mentorship" },
];

const containerVariants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.1 } },
};
const cardVariants = {
  hidden:  { opacity: 0, y: 28 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease: "easeOut" } },
};

export default function HowItWorksSection() {
  const { ref, controls } = useInViewAnimate();

  return (
    <section
      id="how-it-works"
      ref={ref}
      className="py-16 sm:py-20 lg:py-28 px-4 sm:px-6 lg:px-8 bg-background"
    >
      <motion.div
        initial="hidden"
        animate={controls}
        variants={containerVariants}
        className="max-w-7xl mx-auto"
      >
        {/* Header */}
        <motion.div variants={cardVariants} className="text-center mb-12 sm:mb-16">
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-serif font-bold text-foreground mb-4 text-balance">
            Your Journey to Europe
          </h2>
          <p className="text-base sm:text-lg text-muted-foreground max-w-2xl mx-auto">
            A structured 5-phase process from application to placement
          </p>
        </motion.div>

        {/* Steps grid — mobile: 1 col, sm: 2 col, md: 3 col, lg: 5 col */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 sm:gap-5 mb-12 sm:mb-16">
          {steps.map((item, i) => (
            <motion.div
              key={i}
              variants={cardVariants}
              transition={{ delay: i * 0.1 }}
              className="relative group"
            >
              <div className="bg-card rounded-xl p-5 sm:p-6 border border-border hover:border-sustain-primary/50 transition-all duration-300 hover:shadow-xl h-full flex flex-col">
                <div className="flex items-center justify-between mb-4">
                  <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-sustain-primary text-primary-foreground font-serif font-bold flex items-center justify-center text-base sm:text-lg shadow-md flex-shrink-0">
                    {item.step}
                  </div>
                  <item.icon className="w-6 h-6 sm:w-8 sm:h-8 text-sustain-primary/50" />
                </div>
                <h3 className="font-serif font-bold text-foreground mb-1.5 text-base sm:text-lg">{item.title}</h3>
                <p className="text-sm text-muted-foreground mb-2 flex-1">{item.desc}</p>
                <p className="text-xs text-muted-foreground/70 italic">{item.detail}</p>
              </div>

              {/* Connector line — only on lg (5-col layout) */}
              {i < 4 && (
                <div className="hidden lg:block absolute top-11 -right-2.5 w-5 h-px bg-sustain-primary/30 z-10" />
              )}
            </motion.div>
          ))}
        </div>

        {/* Programme Timeline */}
        <motion.div
          variants={cardVariants}
          className="bg-card rounded-2xl border border-sustain-primary/20 p-6 sm:p-8 lg:p-12 text-center"
        >
          <h3 className="text-xl sm:text-2xl lg:text-3xl font-serif font-bold text-foreground mb-6 sm:mb-8">
            Programme Timeline
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            <div className="py-2">
              <div className="text-sm text-muted-foreground mb-2">Launch Date</div>
              <div className="text-lg sm:text-xl font-serif font-bold text-foreground">September 2024</div>
            </div>
            <div className="py-2 sm:border-x border-border">
              <div className="text-sm text-muted-foreground mb-2">Current Status</div>
              <div className="text-lg sm:text-xl font-serif font-bold text-sustain-primary">510 Screened</div>
            </div>
            <div className="py-2">
              <div className="text-sm text-muted-foreground mb-2">Target Completion</div>
              <div className="text-lg sm:text-xl font-serif font-bold text-foreground">May 2027</div>
            </div>
          </div>
        </motion.div>
      </motion.div>
    </section>
  );
}
