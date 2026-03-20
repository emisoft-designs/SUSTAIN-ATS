/**
 * @file lib/motion-variants.ts
 *
 * Centralised Framer Motion variant definitions for the SUSTAIN project.
 *
 * All `ease` values use `as const` so TypeScript narrows them to the literal
 * `Easing` union required by Framer Motion's `Variants` type, preventing:
 *   "Type 'string' is not assignable to type 'Easing | Easing[] | undefined'"
 *
 * ─── Quick import reference ────────────────────────────────────────────────
 *
 *  HeroSection:
 *    import { containerVariants12, heroItemVariants } from "@/lib/motion-variants";
 *
 *  CTASection:
 *    import { containerVariants12, itemVariants } from "@/lib/motion-variants";
 *
 *  AboutSection:
 *    import { containerVariants12, itemVariants } from "@/lib/motion-variants";
 *
 *  HowItWorksSection:
 *    import { containerVariants, cardVariants } from "@/lib/motion-variants";
 *
 *  ImpactSection:
 *    import { containerVariants, itemVariants } from "@/lib/motion-variants";
 *
 *  WhyItMattersSection:
 *    import { containerVariants, cardVariantsScale } from "@/lib/motion-variants";
 *
 *  EligibilitySection:
 *    import { containerVariants, itemVariants } from "@/lib/motion-variants";
 *
 *  StatsSection:
 *    import { statCardVariants } from "@/lib/motion-variants";
 */

import type { Variants } from "framer-motion";

// ─────────────────────────────────────────────────────────────────────────────
// Container variants — stagger wrappers
// ─────────────────────────────────────────────────────────────────────────────

/** Standard stagger — 0.10 s between children (most sections) */
export const containerVariants: Variants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.1 } },
};

/** Fast stagger — 0.08 s (dense card grids) */
export const containerVariantsFast: Variants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.08 } },
};

/** Slow stagger — 0.12 s (HeroSection, CTASection, AboutSection) */
export const containerVariantsSlow: Variants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.12 } },
};

/**
 * Named alias used by HeroSection, CTASection, and AboutSection:
 *   import { containerVariants12, … } from "@/lib/motion-variants";
 * Identical to containerVariantsSlow.
 */
export const containerVariants12 = containerVariantsSlow;

// ─────────────────────────────────────────────────────────────────────────────
// Item / card variants — individual animated children
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Standard fade-up (y 24 px, 0.5 s, easeOut).
 * Used by: ImpactSection, EligibilitySection, CTASection, AboutSection.
 */
export const itemVariants: Variants = {
  hidden:  { opacity: 0, y: 24 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.5, ease: "easeOut" as const },
  },
};

/**
 * Larger fade-up (y 28 px, 0.5 s, easeOut).
 * Used by: HowItWorksSection.
 */
export const cardVariants: Variants = {
  hidden:  { opacity: 0, y: 28 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.5, ease: "easeOut" as const },
  },
};

/**
 * Fade-up with subtle scale (y 24 px, scale 0.98→1, 0.45 s, easeOut).
 * Used by: WhyItMattersSection.
 */
export const cardVariantsScale: Variants = {
  hidden:  { opacity: 0, y: 24, scale: 0.98 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { duration: 0.45, ease: "easeOut" as const },
  },
};

/**
 * Stat card fade-up with subtle scale (y 24 px, scale 0.97→1).
 * Used by: StatsSection (inline variants object replaced with this).
 */
export const statCardVariants: Variants = {
  hidden:  { opacity: 0, y: 24, scale: 0.97 },
  visible: { opacity: 1, y: 0, scale: 1 },
};

/**
 * Hero item — custom cubic-bezier for a premium feel (y 24 px, 0.5 s).
 * Used by: HeroSection.
 */
export const heroItemVariants: Variants = {
  hidden:  { opacity: 0, y: 24 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.5,
      ease: [0.25, 0.46, 0.45, 0.94] as [number, number, number, number],
    },
  },
};