"use client";

import { FieldError } from "@/components/shared/FieldError";

import { Notice } from "@/components/shared/Notice";
import { ShopSelect } from "@/components/shared/ShopSelect";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatPrice } from "@/lib/format";
import { useHandleTransfer, useOrderTransfers } from "@/queries/payments";
import type { Order, Shop, Transfer } from "@/types";
import { Check, Clock, Copy, X } from "lucide-react";
import { useRef, useState } from "react";
import type { FormEvent } from "react";
import { toast } from "sonner";
import { FormSheet } from "@/components/shared/FormSheet";

const CHOICES = {
  CASH: "Espèces à la remise",
  SHOP: "Paiement en boutique avant la remise",
  BANK_TRANSFER: "Virement bancaire",
  MONEY_TRANSFER: "Mandat Western Union ou MoneyGram",
};
const SERVICES = { WESTERN_UNION: "Western Union", MONEYGRAM: "MoneyGram" };
const STATUSES = {
  DECLARED: { label: "À retirer", tone: "ochre", icon: Clock },
  COLLECTED: { label: "Retiré", tone: "teal", icon: Check },
  REJECTED: { label: "Refusé", tone: "red", icon: X },
} as const;

async function copyReference(reference: string) {
  try {
    await navigator.clipboard.writeText(reference);
    toast.success("Référence copiée");
  } catch {
    toast.error("Copie impossible : sélectionnez la référence à la main");
  }
}
const field = "min-h-11 w-full min-w-0 rounded-lg border border-input bg-card px-3";

const shopTime = new Intl.DateTimeFormat("fr-TN", {
  timeZone: "Africa/Tunis", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
});

export function OrderTransfers({ order }: { readonly order: Order }) {
  const transfers = useOrderTransfers(order.id, order.paymentChoice === "MONEY_TRANSFER");
  if (!order.paymentChoice) return null;

  return (
    <div className="mt-3 space-y-3 border-t pt-3 text-sm">
      {/* Un mandat saisi porte déjà son titre */}
      {!transfers.data?.length && <p className="font-medium">{CHOICES[order.paymentChoice]}</p>}
      {order.status === "AWAITING_PAYMENT" && order.paymentDueAt && (
        <p>À payer avant le {shopTime.format(new Date(order.paymentDueAt))}.</p>
      )}
      {transfers.isError && (
        <p role="alert" className="text-destructive">Les mandats sont indisponibles.</p>
      )}
      <ul aria-label="Mandats" className="space-y-3">
        {transfers.data?.map((transfer) => (
          <TransferRow key={transfer.id} order={order} transfer={transfer} />
        ))}
      </ul>
    </div>
  );
}

/** Un mandat attendu : l'encaisser est l'action principale de la fiche. */
export const awaitsMandate = (order: Order) =>
  order.status === "AWAITING_PAYMENT" && order.paymentChoice === "MONEY_TRANSFER";

/** Ce que fera l'encaissement, dit avant de l'enregistrer. Seule une commande en attente sera confirmée. */
function effectOf(status: Order["status"], amountCents: number, dueCents: number) {
  if (status === "CANCELLED") return `La commande reste annulée : ${formatPrice(amountCents / 100)} seront à rembourser.`;
  if (amountCents > dueCents) return `${formatPrice((amountCents - dueCents) / 100)} seront notés « à rembourser ».`;
  const waiting = status === "AWAITING_PAYMENT";
  if (amountCents < dueCents) {
    const missing = `il manquera ${formatPrice((dueCents - amountCents) / 100)}.`;
    return waiting ? `La commande reste en attente : ${missing}` : `Après cet encaissement, ${missing}`;
  }
  return waiting ? "La commande passera « Confirmée »." : "La commande sera soldée.";
}

function TransferRow({ order, transfer }: { readonly order: Order; readonly transfer: Transfer }) {
  const handle = useHandleTransfer(order.id);
  const due = Math.max(0, order.finalAmount - order.paidAmount);
  const [collecting, setCollecting] = useState(false);
  const [amount, setAmount] = useState(due.toFixed(2));
  const [reason, setReason] = useState("");
  const [shop, setShop] = useState<Shop>(order.shop);
  const trigger = useRef<HTMLButtonElement>(null);
  const cents = Math.round(Number(amount) * 100);

  function send(event: FormEvent, action: { amount?: number; shop?: Shop; reason?: string }) {
    event.preventDefault();
    handle.mutate(
      { transferId: transfer.id, ...action },
      {
        onSuccess: () => {
          setCollecting(false);
          toast.success(action.reason === undefined ? "Mandat encaissé." : "Mandat refusé. Le client est prévenu.");
        },
        // Volet ouvert, un toast passerait derrière : l'erreur s'affiche dedans
        onError: (error) => { if (action.reason !== undefined) toast.error(error.message); },
      },
    );
  }

  return (
    <li className="space-y-2 rounded-lg border p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-heading text-lg text-primary">Mandat {SERVICES[transfer.service]}</p>
        <Badge tone={STATUSES[transfer.status].tone} icon={STATUSES[transfer.status].icon} size="sm">
          {STATUSES[transfer.status].label}
        </Badge>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p>
          <span className="block text-xs font-semibold text-muted-foreground uppercase">Référence</span>
          <span className="font-mono text-xl font-bold break-all select-all">{transfer.reference ?? "Effacée"}</span>
        </p>
        {transfer.reference && (
          <Button type="button" variant="outline" onClick={() => void copyReference(transfer.reference!)}>
            <Copy aria-hidden />
            Copier
          </Button>
        )}
      </div>
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1">
        <dt className="text-muted-foreground">Expéditeur</dt>
        <dd className="break-words">
          {[transfer.senderName, transfer.country].filter(Boolean).join(" · ") || "Effacé"}
        </dd>
        {transfer.rejectionReason && (
          <>
            <dt className="text-muted-foreground">Motif</dt>
            <dd className="break-words">{transfer.rejectionReason}</dd>
          </>
        )}
      </dl>
      {transfer.status === "DECLARED" && (
        <>
          <Button ref={trigger} type="button" className="min-h-11 w-full rounded-full sm:w-auto" onClick={() => { handle.reset(); setCollecting(true); }}>
            Encaisser le mandat
          </Button>
          <details>
            <summary className="flex min-h-11 cursor-pointer items-center text-destructive underline">
              L’agence refuse ce mandat
            </summary>
            <form className="flex flex-wrap items-end gap-2" onSubmit={(event) => send(event, { reason })}>
              <label className="grid min-w-40 flex-1 gap-1 font-medium">
                Motif du refus
                <input required maxLength={300} className={field} value={reason}
                  onChange={(event) => setReason(event.target.value)} />
              </label>
              <Button type="submit" variant="destructive" className="min-h-11 rounded-full" disabled={handle.isPending}>
                Refuser le mandat
              </Button>
            </form>
          </details>
        </>
      )}
      {collecting && (
        <FormSheet
          title="Encaisser le mandat"
          description={order.status === "CANCELLED" ? "Commande annulée" : `Reste à payer · ${formatPrice(due)}`}
          pending={handle.isPending}
          triggerRef={trigger}
          onClose={() => setCollecting(false)}
          onSubmit={(event) => send(event, { amount: Number(amount), shop })}
          footer={
            <Button type="submit" className="min-h-11 w-full rounded-full sm:w-auto" disabled={handle.isPending}>
              {handle.isPending ? "Enregistrement…" : `Encaisser ${formatPrice(cents > 0 ? cents / 100 : 0)}`}
            </Button>
          }
        >
          <label className="grid gap-1.5 font-medium">
            Montant remis par l’agence (TND)
            <input type="number" required min="0.01" step="0.01" className={field} value={amount}
              onChange={(event) => setAmount(event.target.value)} />
          </label>
          <ShopSelect label="Caisse qui encaisse" value={shop} onChange={setShop} />
          {/* Trop perçu ou somme insuffisante : en ocre ; le compte juste : en sarcelle */}
          {cents > 0 && (
            <Notice tone={order.status !== "CANCELLED" && cents === Math.round(due * 100) ? "teal" : "ochre"}>
              {effectOf(order.status, cents, Math.round(due * 100))}
            </Notice>
          )}
          {handle.isError && <FieldError>{handle.error.message}</FieldError>}
        </FormSheet>
      )}
    </li>
  );
}
