'use client';

import React, { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";

type BlurTextProps = {
  text?: string;
  as?: "h1" | "h2" | "h3" | "p";
  delay?: number;
  className?: string;
  animateBy?: "words" | "letters";
  direction?: "top" | "bottom";
  threshold?: number;
  rootMargin?: string;
  stepDuration?: number;
};

const BlurText: React.FC<BlurTextProps> = ({
  text = "",
  as: Tag = "h2",
  delay = 60,
  className = "",
  animateBy = "words",
  direction = "top",
  threshold = 0.1,
  rootMargin = "0px",
  stepDuration = 0.35,
}) => {
  const shouldReduceMotion = useReducedMotion();
  const [inView, setInView] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || shouldReduceMotion) {
      setInView(true);
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setInView(true);
          observer.unobserve(el);
        }
      },
      { threshold, rootMargin }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [threshold, rootMargin, shouldReduceMotion]);

  const segments = animateBy === "words" ? text.split(" ") : text.split("");
  const offsetY = direction === "top" ? -12 : 12;

  return (
    <div ref={ref}>
      <Tag className={`flex flex-wrap ${className}`}>
        {segments.map((segment, index) => (
          <motion.span
            key={index}
            initial={
              shouldReduceMotion
                ? { opacity: 1, y: 0 }
                : { opacity: 0, y: offsetY }
            }
            animate={
              inView || shouldReduceMotion
                ? { opacity: 1, y: 0 }
                : { opacity: 0, y: offsetY }
            }
            transition={{
              duration: shouldReduceMotion ? 0 : stepDuration,
              delay: shouldReduceMotion ? 0 : Math.min((index * delay) / 1000, 0.3),
              ease: "easeOut",
            }}
            className="inline-block"
          >
            {segment === " " ? " " : segment}
            {animateBy === "words" && index < segments.length - 1 ? " " : ""}
          </motion.span>
        ))}
      </Tag>
    </div>
  );
};

export default BlurText;
