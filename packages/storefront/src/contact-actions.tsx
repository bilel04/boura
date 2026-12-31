import { MessageCircle, Phone } from "lucide-react";
import type { ElementType } from "react";
import { Button } from "./button";
import { cn } from "./cn";

export interface ContactActionsViewProps {
  phone: string;
  whatsappHref: string;
  phoneHref: string;
  primaryLabel?: string;
  /** `{phone}` est remplacé par le numéro réglé dans l'admin. */
  callLabel?: string;
  number?: boolean;
  /** Sur un bandeau vert. */
  onBrand?: boolean;
  className?: string;
  buttonsId?: string;
  /** Côte à côte dès le téléphone, pour deux libellés courts. */
  row?: boolean;
  /** Le lien des deux boutons : inactif dans l'aperçu de l'admin. */
  anchor?: ElementType;
}

/** WhatsApp et appel, côte à côte ou empilés, avec le numéro en clair si demandé. */
export function ContactActionsView({
  phone,
  whatsappHref,
  phoneHref,
  primaryLabel = "Demander sur WhatsApp",
  callLabel = "Appeler la boutique",
  number = false,
  onBrand = false,
  className,
  buttonsId,
  row = false,
  anchor: Anchor = "a",
}: ContactActionsViewProps) {
  return (
    <div className={cn("flex flex-col gap-3", className)}>
      <div id={buttonsId} className={cn("flex gap-3 sm:flex-row lg:flex-wrap", row ? "flex-row" : "flex-col")}>
        <Button asChild className={cn("sm:flex-auto", row && "flex-1 max-sm:px-4", onBrand && "bg-white text-brand-dark hover:bg-soft")}>
          <Anchor href={whatsappHref} target="_blank" rel="noopener noreferrer">
            <MessageCircle aria-hidden />
            {primaryLabel}
          </Anchor>
        </Button>
        <Button
          asChild
          variant="secondary"
          className={cn("sm:flex-auto", row && "flex-1 max-sm:px-4", onBrand && "border-white text-white hover:bg-white hover:text-brand-dark")}
        >
          <Anchor href={phoneHref}>
            <Phone aria-hidden />
            {callLabel.replace("{phone}", phone)}
          </Anchor>
        </Button>
      </div>
      {number && (
        <p className="flex flex-wrap items-baseline justify-between gap-x-4">
          <span className="text-lg font-semibold text-brand-dark">{phone}</span>
          <span className="text-sm text-muted-foreground">Téléphone et WhatsApp</span>
        </p>
      )}
    </div>
  );
}
