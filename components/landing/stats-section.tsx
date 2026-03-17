"use client";

import { motion } from "framer-motion";
import { useInViewAnimate } from "@/hooks/use-in-view-animate";
import { usePlatformStats } from "@/hooks";

const statCards = [
  { label: "Placements",     color: "text-sustain-primary",   valueKey: "applications" as const, suffix: "+" },
  { label: "Target Year",    color: "text-sustain-secondary", value: "2027" },
  { label: "Countries",      color: "text-sustain-accent",    value: "3" },
  { label: "Legal Migration",color: "text-sustain-primary",   value: "100%" },
];

export default function StatsSection() {
  const { data: stats } = usePlatformStats({ polling: true });
  const { ref, controls } = useInViewAnimate();

  return (
    <section ref={ref} className="py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        {statCards.map((item, i) => {
          const displayValue =
            item.value ??
            (item.valueKey === "applications"
              ? `${stats?.applications?.hired_total ?? "240"}${item.suffix}`
              : "");

          return (
            <motion.div
              key={i}
              initial="hidden"
              animate={controls}
              transition={{ duration: 0.5, delay: i * 0.12 }}
              variants={{
                hidden:   { opacity: 0, y: 24, scale: 0.97 },
                visible:  { opacity: 1, y: 0,  scale: 1    },
              }}
              className="bg-card rounded-xl p-6 sm:p-8 border border-border shadow-sm text-center
                         hover:shadow-md hover:border-sustain-primary/30 transition-all duration-300"
              role="region"
              aria-label={item.label}
            >
              <p className={`text-2xl sm:text-3xl font-serif font-bold ${item.color}`}>
                {displayValue}
              </p>
              <p className="text-xs sm:text-sm text-muted-foreground mt-2">{item.label}</p>
            </motion.div>
          );
        })}
      </div>
    </section>
  );
}
