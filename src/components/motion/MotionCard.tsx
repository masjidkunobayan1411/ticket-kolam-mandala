"use client";

import React from "react";
import { motion, useReducedMotion } from "motion/react";

interface MotionCardProps {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  hoverLift?: boolean;
}

export function MotionCard({
  children,
  className = "",
  delay = 0,
  hoverLift = true,
}: MotionCardProps) {
  const prefersReducedMotion = useReducedMotion();

  if (prefersReducedMotion) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.18 }}
      transition={{
        duration: 0.5,
        delay,
        ease: [0.22, 1, 0.36, 1],
      }}
      whileHover={
        hoverLift
          ? {
              y: -5,
              boxShadow: "0 16px 32px -8px rgba(11, 77, 112, 0.16)",
              transition: { type: "spring", stiffness: 320, damping: 24 },
            }
          : undefined
      }
      className={className}
    >
      {children}
    </motion.div>
  );
}
