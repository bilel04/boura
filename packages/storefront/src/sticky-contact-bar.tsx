import { MessageCircle, Phone } from "lucide-react";
import type { ElementType } from "react";
import { Button } from "./button";
import { cn } from "./cn";

/** Barre fixe mobile, en fin de contenu : elle s'arrête avant le pied de page. */
export function StickyContactBarView({
  shown,
  primaryLabel,
  whatsappHref,
  phoneHref,
  anchor: Anchor = "a",
}: {
  shown: boolean;
  primaryLabel: string;
  whatsappHref: string;
  phoneHref: string;
  anchor?: ElementType;
}) {
  return (
    <div
      data-sticky-contact
      className={cn(
        "sticky bottom-0 z-40 flex gap-2 border-t border-border bg-surface px-3 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] shadow-lg lg:hidden",
        !shown && "invisible",
      )}
    >
      <Button asChild className="min-w-0 flex-1 px-4">
        <Anchor href={whatsappHref} target="_blank" rel="noopener noreferrer">
          <MessageCircle aria-hidden />
          {primaryLabel}
        </Anchor>
      </Button>
      <Button asChild variant="secondary" className="px-4">
        <Anchor href={phoneHref}>
          <Phone aria-hidden />
          Appeler
        </Anchor>
      </Button>
    </div>
  );
}
