"use client";

import { Button } from "@/components/ui/button";
import {
  Ban,
  CheckCircle2,
  LoaderCircle,
  Pencil,
  Plus,
  Power,
} from "lucide-react";
import { Header } from "./Header/Header";

export function CatalogHeader({
  title,
  action,
  onCreate,
}: {
  title: string;
  action: string;
  onCreate: () => void;
}) {
  return (
    <Header
      title={title}
      actions={
        <div className="fixed inset-x-0 bottom-0 border-t bg-card px-4 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] lg:static lg:border-0 lg:bg-transparent lg:p-0">
          <Button
            type="button"
            className="min-h-11 w-full rounded-full lg:w-auto"
            onClick={onCreate}
          >
            <Plus aria-hidden className="size-4" /> {action}
          </Button>
        </div>
      }
    />
  );
}

export function CatalogStatus({ active }: { active: boolean }) {
  const Icon = active ? CheckCircle2 : Ban;
  return (
    <span
      className={`inline-flex w-fit items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${active ? "bg-green-100 text-green-900" : "bg-secondary-fixed text-on-surface-variant"}`}
    >
      <Icon aria-hidden className="size-3.5" />
      {active ? "Actif" : "Inactif"}
    </span>
  );
}

export function CatalogItemActions({
  name,
  active,
  checking = false,
  busy = false,
  onEdit,
  onAvailability,
}: {
  name: string;
  active: boolean;
  checking?: boolean;
  busy?: boolean;
  onEdit: () => void;
  onAvailability: () => void;
}) {
  const action = active ? "Désactiver" : "Activer";
  return (
    <div className="flex items-center gap-2">
      <Button
        type="button"
        variant="outline"
        size="icon"
        className="size-11 text-primary"
        aria-label={`Modifier ${name}`}
        title="Modifier"
        onClick={onEdit}
      >
        <Pencil aria-hidden className="size-4" />
      </Button>
      <Button
        type="button"
        variant="outline"
        size="icon"
        className="size-11 text-primary"
        aria-label={`${action} ${name}`}
        title={action}
        disabled={busy}
        aria-busy={checking || undefined}
        onClick={onAvailability}
      >
        {checking ? (
          <LoaderCircle
            aria-hidden
            className="size-4 motion-safe:animate-spin"
          />
        ) : (
          <Power aria-hidden className="size-4" />
        )}
      </Button>
    </div>
  );
}
