import { TONES, type Tone } from "@/components/ui/badge";
import type { LucideIcon } from "lucide-react";

/** Le type d’une notification : le même rond dans la liste, le détail et l’alerte. */
export function NotificationIcon({ tone, icon: Icon }: { readonly tone: Tone; readonly icon: LucideIcon }) {
  return (
    <span aria-hidden className={`grid size-8 shrink-0 place-items-center rounded-full ${TONES[tone]}`}>
      <Icon className="size-4" />
    </span>
  );
}
