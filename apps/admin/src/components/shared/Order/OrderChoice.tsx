import { Check } from "lucide-react";
import type { ReactNode } from "react";

const optionClass =
  "flex min-h-11 cursor-pointer items-center justify-center gap-1 rounded-lg border border-transparent px-1 text-center text-sm font-medium peer-checked:border-primary peer-checked:bg-card peer-checked:text-primary peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring peer-disabled:cursor-default";

export function OrderChoice({
  label,
  selected,
  children,
}: {
  label: string;
  selected: boolean;
  children: ReactNode;
}) {
  return (
    <label className="min-w-0">
      {children}
      <span className={optionClass}>
        {selected && <Check aria-hidden className="size-3 shrink-0" />}
        {label}
      </span>
    </label>
  );
}
