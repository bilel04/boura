import { CircleCheck, TriangleAlert, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

const TONES: Record<"ochre" | "red" | "teal", { className: string; icon: LucideIcon }> = {
  ochre: { className: "bg-warning-soft text-warning-ink", icon: TriangleAlert },
  red: { className: "bg-error-container text-on-error-container", icon: TriangleAlert },
  teal: { className: "bg-teal-soft text-teal-ink", icon: CircleCheck },
};

/** Encadré d'information : ocre pour avertir, rouge pour une erreur, sarcelle quand tout va bien. */
export function Notice({ tone, icon, action, role, className, children }: {
  readonly tone: keyof typeof TONES;
  readonly icon?: LucideIcon;
  readonly action?: ReactNode;
  readonly role?: "alert" | "status";
  readonly className?: string;
  readonly children: ReactNode;
}) {
  const Icon = icon ?? TONES[tone].icon;
  return (
    <div
      role={role ?? (tone === "red" ? "alert" : "status")}
      className={cn("flex items-start gap-3 rounded-xl p-3 text-sm font-medium", TONES[tone].className, className)}
    >
      <Icon aria-hidden className="mt-0.5 size-4 shrink-0" />
      <div className="min-w-0 flex-1">{children}</div>
      {action}
    </div>
  );
}
