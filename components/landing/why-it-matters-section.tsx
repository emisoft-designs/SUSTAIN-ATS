"use client";

import { motion } from "framer-motion";
import { useInViewAnimate } from "@/hooks";
import { Globe, TrendingUp, BookOpen, Heart } from "lucide-react";
import { Card } from "@/components/ui/card";

const items = [
  { icon: Globe,      title: "Bridging Global STEM Gaps",  desc: "The EU faces a critical shortage of STEM professionals — Nigeria has the talent. SUSTAIN bridges this gap legally and ethically." },
  { icon: TrendingUp, title: "Sustainable Growth",         desc: "Mutual benefits for sending and receiving countries through legal, structured migration with built-in knowledge return pathways." },
  { icon: BookOpen,   title: "Skills Development",         desc: "Comprehensive training via Seefar Academy LMS builds soft skills, cultural fluency, and technical readiness before departure." },
  { icon: Heart,      title: "Long-term Support",          desc: "Integration mentorship, community networks, and professional coaching continue for at least one year after deployment." },
];

const containerVariants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.1 } },
};
const cardVariants = {
  hidden:  { opacity: 0, y: 24, scale: 0.98 },
  visible: { opacity: 1, y: 0,  scale: 1,    transition: { duration: 0.45, ease: "easeOut" } },
};

export default function WhyItMattersSection() {
  const { ref, controls } = useInViewAnimate();

  return (
    <section
      ref={ref}
      className="py-16 sm:py-20 px-4 sm:px-6 lg:px-8 bg-card/50"
    >
      <motion.div
        initial="hidden"
        animate={controls}
        variants={containerVariants}
        className="max-w-5xl mx-auto"
      >
        <motion.div variants={cardVariants} className="text-center mb-10 sm:mb-12">
          <h2 className="text-3xl sm:text-4xl font-serif font-bold text-foreground text-balance mb-3">
            Why SUSTAIN Matters
          </h2>
          <p className="text-base sm:text-lg text-muted-foreground max-w-xl mx-auto">
            A programme designed for impact at every level
          </p>
        </motion.div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 sm:gap-8">
          {items.map((item, i) => (
            <motion.div key={i} variants={cardVariants} transition={{ delay: i * 0.08 }}>
              <Card className="p-6 sm:p-8 h-full hover:shadow-lg hover:border-sustain-secondary/40 transition-all duration-300 group">
                <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-sustain-secondary/15 flex items-center justify-center mb-4 group-hover:bg-sustain-secondary/25 transition-colors duration-300">
                  <item.icon className="w-5 h-5 sm:w-6 sm:h-6 text-sustain-secondary" />
                </div>
                <h3 className="font-serif font-bold text-foreground mb-2 text-base sm:text-lg">
                  {item.title}
                </h3>
                <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">{item.desc}</p>
              </Card>
            </motion.div>
          ))}
        </div>
      </motion.div>
    </section>
  );
}
