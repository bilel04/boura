"use client";

import { useSettingsNavigation } from "@/components/shared/Settings/SettingsNavigation";
import { SHOP_LABELS } from "@/components/shared/ShopSelect";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { formatHour, formatShortDay } from "@/lib/format";
import { useCatalogMutation, useDayOrders } from "@/queries/slots";
import { slotsService } from "@/services/slots";
import type { ClosedDay, Shop } from "@/types";
import { X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent, type ReactNode, type RefObject } from "react";
import { toast } from "sonner";
import { failed } from "./failed";

type DayOrder = ClosedDay["orders"][number];

const plural = (count: number) => (count > 1 ? "s" : "");

function OrderList({ orders, showShop, actions }: {
  readonly orders: DayOrder[];
  readonly showShop: boolean;
  readonly actions?: (order: DayOrder) => ReactNode;
}) {
  if (!orders.length) return null;
  return (
    <ul aria-label="Commandes du jour" className="divide-y rounded-xl border">
      {orders.map((order) => (
        <li key={order.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
          <div className="min-w-0">
            <p className="break-words font-medium">
              {order.startTime && `${formatHour(order.startTime)} · `}{order.customerName}
            </p>
            <p className="text-sm text-muted-foreground">
              n° {order.orderNumber}{showShop && ` · ${SHOP_LABELS[order.shop]}`}
            </p>
          </div>
          {actions && <div className="flex gap-2">{actions(order)}</div>}
        </li>
      ))}
    </ul>
  );
}

function BothShops({ checked, onChange }: { readonly checked: boolean; readonly onChange: (checked: boolean) => void }) {
  return (
    <label className="flex min-h-11 items-center gap-2 text-sm">
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      Les deux boutiques
    </label>
  );
}

/** Les commandes se voient avant de confirmer la fermeture. */
export function CloseDayDialog({ date, shop, triggerRef, onClose }: {
  readonly date: string;
  readonly shop: Shop;
  readonly triggerRef: RefObject<HTMLButtonElement | null>;
  readonly onClose: () => void;
}) {
  const [both, setBoth] = useState(false);
  const [note, setNote] = useState("");
  const orders = useDayOrders(date, both ? undefined : shop);
  const close = useCatalogMutation(slotsService.closeDay, {
    onSuccess: () => toast.success("Journée fermée"),
    onError: failed,
  });
  const count = orders.data?.length;

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!orders.data || close.isPending) return;
    close.mutate({ date, shop: both ? undefined : shop, note: note.trim() || undefined }, { onSuccess: onClose });
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        data-dialog-over-toasts
        showCloseButton={false}
        restoreFocusTo={triggerRef}
        className="max-h-[92dvh] overflow-y-auto sm:max-w-md"
      >
        <div className="flex items-start justify-between gap-2">
          <DialogTitle className="font-heading text-xl text-primary">Fermer le {formatShortDay(date)} ?</DialogTitle>
          <Button type="button" variant="outline" size="icon" className="size-11 shrink-0 rounded-lg" aria-label="Fermer" onClick={onClose}>
            <X aria-hidden className="size-5" />
          </Button>
        </div>
        <DialogDescription>
          {both ? "Le site ne proposera plus cette date, dans les deux boutiques." : `Le site ne proposera plus cette date à ${SHOP_LABELS[shop]}.`}{" "}
          {count === 0 && "Aucune commande n’est prise ce jour-là."}
          {count === 1 && "1 commande est déjà prise ; elle n’est pas annulée et personne n’est prévenu."}
          {count !== undefined && count > 1 && `${count} commandes sont déjà prises ; elles ne sont pas annulées et personne n’est prévenu.`}
        </DialogDescription>
        <form onSubmit={submit} className="grid gap-3">
          {orders.isPending && <p role="status">Chargement des commandes…</p>}
          {orders.isError && (
            <p role="alert" className="flex flex-wrap items-center gap-2 text-destructive">
              Impossible de charger les commandes.
              <Button type="button" variant="outline" className="min-h-11 rounded-full" onClick={() => void orders.refetch()}>Réessayer</Button>
            </p>
          )}
          {orders.data && <OrderList orders={orders.data} showShop={both} />}
          <BothShops checked={both} onChange={setBoth} />
          <label className="grid gap-1.5 text-sm font-medium">
            Raison (facultatif)
            <input
              className="min-h-11 w-full rounded-lg border border-input bg-card px-3 py-2 text-foreground"
              placeholder="Ex. inventaire"
              maxLength={200}
              value={note}
              onChange={(event) => setNote(event.target.value)}
            />
          </label>
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="neutral" className="min-h-11 rounded-full" onClick={onClose}>Garder ouverte</Button>
            <Button type="submit" variant="destructive" className="min-h-11 rounded-full" disabled={!orders.data || close.isPending}>Fermer la journée</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Tant que la journée est fermée, la liste reste : à appeler ou déplacer. */
export function ClosedDayPanel({ date, shop }: { readonly date: string; readonly shop: Shop }) {
  const [both, setBoth] = useState(false);
  const orders = useDayOrders(date, shop);
  const router = useRouter();
  const confirmLeave = useSettingsNavigation();
  const reopen = useCatalogMutation(slotsService.reopenDay, { onError: failed });
  const count = orders.data?.length;

  return (
    <section aria-label="Journée fermée" className="space-y-3 rounded-2xl border bg-card p-4">
      <p role="status" className="font-semibold">
        Journée fermée.{" "}
        {count === 0 && "Aucune commande ce jour-là."}
        {count !== undefined && count > 0 && `${count} commande${plural(count)} à prévenir ou déplacer.`}
      </p>
      {orders.isPending && <p>Chargement des commandes…</p>}
      {orders.isError && (
        <p role="alert" className="flex flex-wrap items-center gap-2 text-destructive">
          Impossible de charger les commandes.
          <Button type="button" variant="outline" className="min-h-11 rounded-full" onClick={() => void orders.refetch()}>Réessayer</Button>
        </p>
      )}
      {orders.data && (
        <OrderList
          orders={orders.data}
          showShop={false}
          actions={(order) => (
            <>
              <Button asChild variant="outline" className="min-h-11 rounded-full">
                <a href={`tel:${order.customerPhone}`} aria-label={`Appeler · ${order.customerName}`}>Appeler</a>
              </Button>
              {/* Le volet « Déplacer » est dans la fiche */}
              <Button asChild variant="outline" className="min-h-11 rounded-full">
                <Link href={`/orders/${order.id}`} aria-label={`Déplacer · ${order.customerName}`} onNavigate={(event) => {
                  if (confirmLeave?.(() => router.push(`/orders/${order.id}`))) event.preventDefault();
                }}>Déplacer</Link>
              </Button>
            </>
          )}
        />
      )}
      <div className="flex flex-wrap items-center justify-end gap-3">
        <BothShops checked={both} onChange={setBoth} />
        <Button
          type="button"
          variant="outline"
          className="min-h-11 rounded-full"
          disabled={reopen.isPending}
          onClick={() => reopen.mutate({ date, shop: both ? undefined : shop })}
        >
          Rouvrir la journée
        </Button>
      </div>
    </section>
  );
}
