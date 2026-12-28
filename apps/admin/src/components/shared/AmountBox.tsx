import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/** Un montant qui doit se voir : ocre pour une somme à recevoir, sarcelle pâle quand c'est soldé. */
export function AmountBox({ label, amount, tone, children }: {
  readonly label: string;
  readonly amount: string;
  readonly tone: "due" | "settled";
  readonly children?: ReactNode;
}) {
  return (
    <div className={cn("rounded-2xl p-4", tone === "due" ? "bg-warning-soft text-warning-ink" : "bg-settled-soft text-foreground")}>
      <p className="text-xs font-semibold tracking-wide uppercase">{label}</p>
      <p className="font-heading text-4xl tabular-nums">{amount}</p>
      {children && <div className="text-sm">{children}</div>}
    </div>
  );
}
