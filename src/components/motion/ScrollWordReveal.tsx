"use client";

import React, { useEffect, useMemo, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

interface ScrollWordRevealProps {
  text: string;
  as?: "h1" | "h2" | "h3" | "p";
  className?: string;
  immediate?: boolean;
  stagger?: number;
}

export function ScrollWordReveal({
  text,
  as: Tag = "h2",
  className = "",
  immediate = false,
  stagger = 0.06,
}: ScrollWordRevealProps) {
  const containerRef = useRef<HTMLHeadingElement | null>(null);
  const words = useMemo(() => text.trim().split(/\s+/).filter(Boolean), [text]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof window === "undefined") return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const wordNodes = el.querySelectorAll<HTMLElement>("[data-word-reveal]");
    if (wordNodes.length === 0) return;

    if (reducedMotion) {
      gsap.set(wordNodes, { yPercent: 0, opacity: 1 });
      return;
    }

    const ctx = gsap.context(() => {
      if (immediate) {
        gsap.fromTo(
          wordNodes,
          { yPercent: 105, opacity: 0 },
          {
            yPercent: 0,
            opacity: 1,
            duration: 0.7,
            stagger,
            ease: "power3.out",
            clearProps: "transform",
          }
        );
      } else {
        gsap.fromTo(
          wordNodes,
          { yPercent: 105, opacity: 0 },
          {
            yPercent: 0,
            opacity: 1,
            duration: 0.65,
            stagger,
            ease: "power3.out",
            clearProps: "transform",
            scrollTrigger: {
              trigger: el,
              start: "top 88%",
              once: true,
            },
          }
        );
      }
    }, containerRef);

    return () => ctx.revert();
  }, [immediate, stagger, text]);

  return (
    <Tag ref={containerRef} className={className} aria-label={text}>
      {words.map((word, idx) => (
        <React.Fragment key={`${word}-${idx}`}>
          <span className="inline-block overflow-hidden align-bottom pb-[0.06em] -mb-[0.06em]">
            <span data-word-reveal className="inline-block will-change-transform">
              {word}
            </span>
          </span>
          {idx < words.length - 1 ? " " : null}
        </React.Fragment>
      ))}
    </Tag>
  );
}
