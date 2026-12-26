import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

export const TONES = {
  blue: "bg-info-soft text-info-ink",
  teal: "bg-teal-soft text-teal-ink",
  violet: "bg-violet-soft text-violet-ink",
  green: "bg-success-soft text-success-ink",
  ochre: "bg-warning-soft text-warning-ink",
  red: "bg-error-container text-on-error-container",
  mauve: "bg-mauve-soft text-mauve-ink",
  neutral: "bg-muted text-muted-foreground",
} as const;

export type Tone = keyof typeof TONES;

/** Un statut : toujours une icône et un libellé, jamais la couleur seule. */
export function Badge({ tone, icon: Icon, size = "md", className, children }: {
  readonly tone: Tone;
  readonly icon: LucideIcon;
  readonly size?: "sm" | "md";
  readonly className?: string;
  readonly children: ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex w-fit items-center gap-1.5 rounded-full font-semibold whitespace-nowrap",
        TONES[tone],
        size === "sm" ? "px-2 py-0.5 text-xs" : "px-3 py-1 text-sm",
        className,
      )}
    >
      <Icon aria-hidden className="size-3.5 shrink-0" />
      {children}
    </span>
  );
}
