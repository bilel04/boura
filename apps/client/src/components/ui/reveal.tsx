"use client";

import { useEffect, useRef } from "react";

import { cn } from "@/lib/utils";

// Fades its content in as it scrolls into view. What is already on screen, and
// every visitor who asked for less motion, sees it at once; so does anyone
// without JavaScript, since the content is only hidden once the page is live.
// The phase lives in a `data-reveal` attribute set on the element, not in React
// state: hiding it needs no extra render once the page is live.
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

  useEffect(() => {
    const el = ref.current;
    if (!el || !("IntersectionObserver" in window)) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (el.getBoundingClientRect().top < window.innerHeight) return;

    el.dataset.reveal = "hidden";
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          el.style.transitionDelay = `${delay}ms`;
          el.dataset.reveal = "shown";
          observer.disconnect();
        }
      },
      { rootMargin: "0px 0px -10% 0px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [delay]);

  return (
    <div
      ref={ref}
      className={cn(
        "data-[reveal=hidden]:translate-y-6 data-[reveal=hidden]:opacity-0",
        "data-[reveal=shown]:transition-[opacity,translate] data-[reveal=shown]:duration-700 data-[reveal=shown]:ease-out",
        className,
      )}
    >
      {children}
    </div>
  );
}
