import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { ReactNode } from "react";

/** Les trois états d'une liste du back-office : chargement, vide, erreur. */
export function LoadError({ title, onRetry }: { readonly title: string; readonly onRetry: () => void }) {
  return (
    <section role="alert" className="space-y-3 rounded-2xl border bg-card p-6 text-center">
      <h2 className="font-heading text-xl text-primary">{title}</h2>
      <p className="text-sm text-muted-foreground">Vérifiez votre connexion.</p>
      <Button type="button" className="min-h-11 rounded-full" onClick={onRetry}>Réessayer</Button>
    </section>
  );
}

export function EmptyState({ title, text, children }: {
  readonly title: string;
  readonly text: string;
  readonly children?: ReactNode;
}) {
  return (
    <section className="space-y-3 rounded-2xl border border-dashed bg-card p-6 text-center">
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
