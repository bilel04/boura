import { TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * Message d'erreur sous un champ. Le champ prend `aria-invalid` (bord rouge)
 * et `aria-describedby={id}`.
 */
export function FieldError({ id, className, children }: {
  readonly id?: string;
  readonly className?: string;
  readonly children?: ReactNode;
}) {
  if (!children) return null;
  return (
    <span id={id} role="alert" className={cn("flex items-start gap-1.5 text-sm font-medium text-destructive", className)}>
      <TriangleAlert aria-hidden className="mt-0.5 size-3.5 shrink-0" />
      <span>{children}</span>
    </span>
  );
}
