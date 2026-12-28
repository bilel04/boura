import { cn } from "@/lib/utils";
import { useId } from "react";
import type { ReactNode } from "react";

/**
 * Une carte d’une section des réglages. Sur téléphone, la section repliable
 * l’entoure déjà : la carte n’y garde que son titre.
 */
export function SettingsCard({ title, description, titleClassName, children }: {
  readonly title: string;
  readonly description?: string;
  readonly titleClassName?: string;
  readonly children: ReactNode;
}) {
  const id = useId();

  return (
    <div role="group" aria-labelledby={id} className="min-w-0 space-y-4 lg:rounded-2xl lg:border lg:bg-card lg:p-6">
      <div className={cn(!description && titleClassName)}>
        <h3 id={id} className={cn("font-heading text-lg text-primary lg:text-xl", titleClassName)}>{title}</h3>
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
      </div>
      {children}
    </div>
  );
}
