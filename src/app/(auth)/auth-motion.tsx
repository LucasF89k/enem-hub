"use client"

import { motion, useReducedMotion } from "framer-motion"

/** Entrada suave (opacity + y 8px). Respeita prefers-reduced-motion. */
export function AuthMotion({ children, className }: { children: React.ReactNode; className?: string }) {
  const reduce = useReducedMotion()
  return (
    <motion.div
      className={className}
      initial={reduce ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: [0.2, 0.8, 0.2, 1] }}
    >
      {children}
    </motion.div>
  )
}
