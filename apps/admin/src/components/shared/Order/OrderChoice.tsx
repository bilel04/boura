import type { ReactNode } from "react";
import { radioChipClass } from "@/components/shared/Segmented";

/** Une pastille de choix autour de son bouton radio. */
export function OrderChoice({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="min-w-0">
      {children}
      <span className={radioChipClass}>{label}</span>
    </label>
  );
}
