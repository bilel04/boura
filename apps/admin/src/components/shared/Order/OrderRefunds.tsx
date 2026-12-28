"use client";

import { FieldError } from "@/components/shared/FieldError";

import { ShopSelect } from "@/components/shared/ShopSelect";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api/axios";
import { formatDate, formatPrice } from "@/lib/format";
import { useCancelRefund, useCloseRefund, useOrderRefunds, useRefund } from "@/queries/payments";
import type { Order, Refund, Shop } from "@/types";
import { useRef, useState } from "react";
import type { FormEvent, RefObject } from "react";
import { toast } from "sonner";
import { FormSheet } from "@/components/shared/FormSheet";

const field =
  "min-h-11 w-full rounded-lg border border-input bg-card px-3 py-2";

const shopDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Tunis" });

/** Ce qui peut encore être rendu, en centimes. */
export function refundableCents(order: Pick<Order, "paidAmount" | "refundedAmount">) {
  return Math.max(
    0,
    Math.round(order.paidAmount * 100) - Math.round((order.refundedAmount ?? 0) * 100),
  );
}

function message(error: unknown) {
  return error instanceof ApiError && error.statusCode > 0 && error.statusCode < 500
    ? error.message
    : "La réponse n’est pas arrivée. Réessayez : la même saisie ne sera pas enregistrée deux fois.";
}

/** Ce que la boutique doit : tout l'encaissé d'une annulation, sinon le seul trop-perçu. */
export function owedCents(order: Order) {
  const held = refundableCents(order);
  if (order.status === "CANCELLED") return held;
  return Math.max(0, held - Math.round(order.finalAmount * 100));
}

/** Après la remise de la commande, tout ce qui a été encaissé peut aussi être rendu. */
export function returnableCents(order: Order) {
  return order.status === "DELIVERED" ? refundableCents(order) : owedCents(order);
}

function RefundDialog({
  order,
  triggerRef,
  onClose,
}: {
  order: Order;
  triggerRef: RefObject<HTMLButtonElement | null>;
  onClose: () => void;
}) {
  // Figé à l'ouverture : après une réponse perdue, la fiche rechargée ne doit pas
  // empêcher de renvoyer la même saisie
  const [available] = useState(() => returnableCents(order));
  // Un trop-perçu est proposé tel quel, même sur une commande livrée
  const [amount, setAmount] = useState((((order.refundPending && owedCents(order)) || available) / 100).toFixed(2));
  const [reason, setReason] = useState("");
  const [handedTo, setHandedTo] = useState("");
  const [shop, setShop] = useState<Shop>(order.shop);
  const [closes, setCloses] = useState(false);
  const [error, setError] = useState("");
  // Une saisie, un identifiant : la renvoyer ne rembourse pas deux fois
  const [requestId] = useState(() => crypto.randomUUID());
  const locked = useRef(false);
  const refund = useRefund(order.id);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (locked.current) return;
    locked.current = true;
    setError("");
    try {
      await refund.mutateAsync({
        amount: Math.round(Number(amount) * 100) / 100,
        reason: reason.trim(),
        handedTo: handedTo.trim() || undefined,
        shop,
        closes: closes || undefined,
        requestId,
      });
      toast.success("Remboursement enregistré");
      onClose();
    } catch (cause) {
      setError(message(cause));
    } finally {
      locked.current = false;
    }
  }

  return (
    <FormSheet
      title="Rembourser en espèces"
      description={`À rendre au plus · ${formatPrice(available / 100)}`}
      pending={refund.isPending}
      triggerRef={triggerRef}
      onClose={() => {
        if (!locked.current) onClose();
      }}
      onSubmit={submit}
      footer={
        <Button
          type="submit"
          className="min-h-11 w-full rounded-full sm:w-auto"
          disabled={refund.isPending}
        >
          {refund.isPending ? "Enregistrement…" : "Enregistrer le remboursement"}
        </Button>
      }
    >
      <fieldset disabled={refund.isPending} className="grid gap-3">
        <legend className="sr-only">Remboursement</legend>
        <label className="grid gap-1.5 font-medium">
          Montant rendu (TND)
          <input
            className={field}
            type="number"
            required
            min="0.01"
            max={(available / 100).toFixed(2)}
            step="0.01"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
          />
        </label>
        <label className="grid gap-1.5 font-medium">
          Motif
          <input
            className={field}
            required
            maxLength={500}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
        </label>
        <label className="grid gap-1.5 font-medium">
          Remis à, si ce n’est pas l’acheteur (facultatif)
          <input
            className={field}
            maxLength={120}
            value={handedTo}
            onChange={(event) => setHandedTo(event.target.value)}
          />
        </label>
        <ShopSelect label="Caisse qui rend l’argent" value={shop} onChange={setShop} />
        {order.refundPending && (
          <label className="flex min-h-11 items-center gap-2">
            <input
              type="checkbox"
              checked={closes}
              onChange={(event) => setCloses(event.target.checked)}
            />
            Rien d’autre ne sera rendu sur cette commande
          </label>
        )}
      </fieldset>
      {error && (
        <FieldError>
          {error}
        </FieldError>
      )}
    </FormSheet>
  );
}

function RefundRow({ orderId, refund }: { orderId: string; refund: Refund }) {
  const [correcting, setCorrecting] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const cancel = useCancelRefund(orderId);
  // L'API refuse après le jour même : inutile de proposer le bouton
  const today = shopDay.format(new Date(refund.refundedAt)) === shopDay.format(new Date());

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    try {
      await cancel.mutateAsync({ refundId: refund.id, reason: reason.trim() });
      toast.success("Écriture annulée");
    } catch (cause) {
      setError(message(cause));
    }
  }

  return (
    <li className="space-y-2 py-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="break-words font-medium">{refund.reason}</p>
          <p className="text-xs text-muted-foreground">
            {formatDate(refund.refundedAt, "d MMM yyyy · HH:mm")}
            {refund.handedTo && ` · remis à ${refund.handedTo}`}
          </p>
          {refund.voidedAt ? (
            <p className="text-xs font-semibold break-words text-destructive">
              Écriture annulée : {refund.voidReason}
            </p>
          ) : (
            <p className="text-xs text-muted-foreground">Correction possible le jour même seulement</p>
          )}
        </div>
        <span
          className={`shrink-0 font-medium tabular-nums ${refund.voidedAt ? "text-destructive line-through" : ""}`}
        >
          − {formatPrice(refund.amount)}
        </span>
      </div>
      {!refund.voidedAt && today && !correcting && (
        <Button
          type="button"
          variant="destructiveOutline"
          className="min-h-11 rounded-full"
          onClick={() => setCorrecting(true)}
        >
          Annuler l’écriture
        </Button>
      )}
      {!refund.voidedAt && correcting && (
        <form onSubmit={submit} className="grid gap-2">
          <label className="grid gap-1.5 text-sm font-medium">
            Pourquoi annuler cette écriture ?
            <input
              className={field}
              required
              maxLength={500}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              disabled={cancel.isPending}
            />
          </label>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" variant="destructive" className="min-h-11 rounded-full" disabled={cancel.isPending}>
              Annuler l’écriture
            </Button>
            <Button
              type="button"
              variant="neutral"
              className="min-h-11 rounded-full"
              onClick={() => setCorrecting(false)}
              disabled={cancel.isPending}
            >
              Garder l’écriture
            </Button>
          </div>
          {error && (
            <FieldError>
              {error}
            </FieldError>
          )}
        </form>
      )}
    </li>
  );
}

function CloseRefund({ orderId, owed }: { orderId: string; owed: number }) {
  const [asking, setAsking] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const close = useCloseRefund(orderId);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    try {
      await close.mutateAsync(reason.trim());
      toast.success("Commande clôturée sans autre remboursement");
    } catch (cause) {
      setError(message(cause));
    }
  }

  if (!asking) {
    return (
      <Button
        type="button"
        variant="link"
        className="px-0"
        onClick={() => setAsking(true)}
      >
        Clore sans rembourser
      </Button>
    );
  }

  return (
    <form onSubmit={submit} className="grid w-full gap-2">
      <label className="grid gap-1.5 text-sm font-medium">
        Pourquoi ne plus rien rendre ?
        <input
          className={field}
          required
          maxLength={500}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          disabled={close.isPending}
        />
      </label>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant="destructiveOutline" className="h-auto min-h-11 rounded-full py-2 whitespace-normal" disabled={close.isPending}>
          Clore sans rendre {formatPrice(owed / 100)}
        </Button>
        <Button
          type="button"
          variant="neutral"
          className="min-h-11 rounded-full"
          onClick={() => setAsking(false)}
          disabled={close.isPending}
        >
          Garder à rembourser
        </Button>
      </div>
      {error && (
        <FieldError>
          {error}
        </FieldError>
      )}
    </form>
  );
}

export function OrderRefunds({ order }: { readonly order: Order }) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const refunds = useOrderRefunds(order.id);
  const canRefund = returnableCents(order) > 0;
  const rows = refunds.data ?? [];

  if (!canRefund && !open && rows.length === 0 && !refunds.isError && !order.refundClosedReason) {
    return null;
  }

  // « À rembourser » est déjà dit, en grand, en tête de la carte argent
  return (
    <div className="space-y-2">
      {canRefund && (
        <Button ref={trigger} type="button" className="w-full" onClick={() => setOpen(true)}>
          Rembourser
        </Button>
      )}
      {order.refundPending && <CloseRefund orderId={order.id} owed={owedCents(order)} />}
      {order.status !== "CANCELLED" && (order.refundedAmount ?? 0) > 0 && (
        <p className="text-sm font-medium">
          Remboursé · {formatPrice(order.refundedAmount)}
        </p>
      )}
      {order.refundClosedReason && (
        <p className="break-words text-sm text-muted-foreground">
          Clôturée sans autre remboursement : {order.refundClosedReason}
        </p>
      )}
      {refunds.isError && (
        <p role="alert" className="text-sm text-destructive">
          Les remboursements sont indisponibles.
        </p>
      )}
      {rows.length > 0 && <h2 className="border-t pt-3 font-heading text-lg text-primary">Remboursements</h2>}
      {rows.length > 0 && (
        <ul aria-label="Remboursements" className="divide-y">
          {rows.map((refund) => (
            <RefundRow key={refund.id} orderId={order.id} refund={refund} />
          ))}
        </ul>
      )}
      {open && (
        <RefundDialog order={order} triggerRef={trigger} onClose={() => setOpen(false)} />
      )}
    </div>
  );
}
