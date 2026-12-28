import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Flower, RotateCcw, TriangleAlert, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

/** Les trois états d'une liste du back-office : chargement, vide, erreur. */
const arch = "mx-auto w-full max-w-md space-y-3 rounded-t-[10rem] rounded-b-2xl border border-dashed border-input bg-card px-6 pt-10 pb-6 text-center";

export function ListError({ title, onRetry }: { readonly title: string; readonly onRetry: () => void }) {
  return (
    <section role="alert" className={arch}>
      <TriangleAlert aria-hidden className="mx-auto size-8 text-primary-hover" />
      <h2 className="font-heading text-xl text-primary">{title}</h2>
      <p className="text-sm text-muted-foreground">Vérifiez la connexion puis réessayez.</p>
      <Button type="button" variant="outline" onClick={onRetry}>
        <RotateCcw aria-hidden /> Réessayer
      </Button>
    </section>
  );
}

export function EmptyState({ title, text, icon: Icon = Flower, children }: {
  readonly title: string;
  readonly text: string;
  readonly icon?: LucideIcon;
  readonly children?: ReactNode;
}) {
  return (
    <section className={arch}>
      <Icon aria-hidden className="mx-auto size-8 text-primary-hover" />
      <h2 className="font-heading text-xl text-primary">{title}</h2>
      <p className="text-sm text-muted-foreground">{text}</p>
      {children}
    </section>
  );
}

export function ListSkeleton({ label }: { readonly label: string }) {
  return (
    <div role="status" aria-label={label} className="grid gap-3">
      {[0, 1, 2].map((row) => <Skeleton key={row} className="h-28 rounded-2xl" />)}
    </div>
  );
}
