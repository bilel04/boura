import { Button } from "@/components/ui/button";
import { ExternalLink, TriangleAlert, type LucideIcon } from "lucide-react";
import { useId } from "react";

export interface ShopLink {
  label: string;
  icon: LucideIcon;
  /** Absent : la valeur est à corriger, il n'y a rien à tester. */
  href?: string;
  /** Ce que le lien vise, en clair. */
  target?: string;
}

/** Les liens que le client ouvre, essayables avant tout enregistrement. */
export function ShopLinks({ text, links }: { readonly text: string; readonly links: ShopLink[] }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="rounded-xl border bg-muted/40 p-3">
      <h4 id={id} className="text-sm font-semibold">Ce que le client ouvre</h4>
      <p className="text-sm text-muted-foreground">{text}</p>
      <ul className="mt-2 divide-y">
        {links.map(({ label, icon: Icon, href, target }) => (
          <li key={label} className="flex min-h-14 items-center gap-3 py-2">
            <Icon aria-hidden className="size-4 shrink-0" />
            <span className="min-w-0 flex-1 text-sm">
              <span className="block font-medium">{label}</span>
              <span className="block break-all text-muted-foreground">{href ? target : "À corriger avant de tester"}</span>
            </span>
            {href ? (
              <Button asChild variant="outline" className="min-h-11 rounded-full">
                <a href={href} target="_blank" rel="noopener noreferrer" aria-label={`Tester · ${label}`}>
                  Tester
                  <ExternalLink aria-hidden />
                </a>
              </Button>
            ) : (
              <TriangleAlert aria-hidden className="size-4 shrink-0 text-destructive" />
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
