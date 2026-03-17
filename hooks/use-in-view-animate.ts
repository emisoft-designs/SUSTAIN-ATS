'use client'

import { useRef, useEffect } from 'react'
import { useAnimation } from 'framer-motion'
import type { AnimationControls } from 'framer-motion'

export function useInViewAnimate(threshold = 0.15): {
  ref: React.RefObject<HTMLElement | null>
  controls: AnimationControls
} {
  const ref = useRef<HTMLElement | null>(null)
  const controls = useAnimation()

  useEffect(() => {
    const node = ref.current
    if (!node) return

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          controls.start('visible')
        }
      },
      { threshold }
    )

    observer.observe(node)
    return () => observer.disconnect()
  }, [controls, threshold])

  return { ref, controls }
}
