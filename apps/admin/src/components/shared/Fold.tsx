"use client";

import { ChevronDown } from "lucide-react";
import { useState, useSyncExternalStore, type ReactNode } from "react";

import { cn } from "@/lib/utils";

const WIDE = "(min-width: 1024px)";

function subscribe(onChange: () => void) {
  const query = window.matchMedia(WIDE);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

const useWide = () => useSyncExternalStore(subscribe, () => window.matchMedia(WIDE).matches, () => false);

/** Une carte repliable : ouverte d'office sur ordinateur, repliée avec un résumé sur mobile. */
export function Fold({ title, summary, defaultOpen, className, children }: {
  readonly title: ReactNode;
  /** Ce qu'il faut savoir sans ouvrir. */
  readonly summary?: ReactNode;
  readonly defaultOpen?: boolean;
  readonly className?: string;
  readonly children: ReactNode;
}) {
  const [chosen, setChosen] = useState<boolean>();
  const wide = useWide();
  const open = chosen ?? defaultOpen ?? wide;
  return (
    <details open={open} className={cn("min-w-0 rounded-2xl border bg-card", className)}>
      <summary
        onClick={(event) => {
          event.preventDefault();
          setChosen(!open);
        }}
        className="flex min-h-14 cursor-pointer list-none items-center gap-3 px-4 py-2 [&::-webkit-details-marker]:hidden"
      >
        <div className="min-w-0 flex-1">
          <h2 className="flex flex-wrap items-center gap-2 font-heading text-lg text-primary">{title}</h2>
          {!open && summary && <p className="text-sm break-words text-muted-foreground">{summary}</p>}
        </div>
        <ChevronDown aria-hidden className={cn("size-5 shrink-0 text-primary", open && "rotate-180")} />
      </summary>
      <div className="px-4 pb-4">{children}</div>
    </details>
  );
}
