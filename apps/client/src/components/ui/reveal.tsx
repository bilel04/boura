"use client";

import { useEffect, useRef, useState } from "react";

import { cn } from "@/lib/utils";

type Phase = "idle" | "hidden" | "shown";

// Fades its content in as it scrolls into view. What is already on screen, and
// every visitor who asked for less motion, sees it at once; so does anyone
// without JavaScript, since the content is only hidden once the page is live.
export function Reveal({
  children,
  className,
  delay = 0,
}: {
  children: React.ReactNode;
  className?: string;
  /** Milliseconds to wait once visible, to stagger siblings. */
  delay?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<Phase>("idle");

  useEffect(() => {
    const el = ref.current;
    if (!el || !("IntersectionObserver" in window)) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (el.getBoundingClientRect().top < window.innerHeight) return;

    setPhase("hidden");
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setPhase("shown");
          observer.disconnect();
        }
      },
      { rootMargin: "0px 0px -10% 0px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      style={phase === "shown" ? { transitionDelay: `${delay}ms` } : undefined}
      className={cn(
        phase === "hidden" && "translate-y-6 opacity-0",
        phase === "shown" && "transition-[opacity,translate] duration-700 ease-out",
        className,
      )}
    >
      {children}
    </div>
  );
}
