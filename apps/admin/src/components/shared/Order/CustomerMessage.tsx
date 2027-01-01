"use client";

import { Notice } from "@/components/shared/Notice";
import { chipClass } from "@/components/shared/Segmented";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { formatPrice } from "@/lib/format";
import { ordersService } from "@/services/orders";
import type { Order } from "@/types";
import { useQuery } from "@tanstack/react-query";
import { Lock, MessageCircle } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { moneyNow } from "./OrderNow";
import { nextAction } from "./OrderStatusActions";

/** Le prénom suffit pour choisir à qui écrire. */
const firstName = (name: string) => name.trim().split(/\s+/)[0];

const CLOSED = ["DELIVERED", "CANCELLED"];

/**
 * Le client sans e-mail ne reçoit rien tout seul, et la personne qui reçoit un
 * cadeau n'a jamais d'e-mail : le texte est prêt, l'envoi reste à faire dans
 * WhatsApp. Aucune trace n'est gardée, l'admin ne peut pas la connaître.
 */
export function CustomerMessage({ order, open, onOpen, onClose }: {
  readonly order: Order;
  /** Le message à montrer d'abord ; `null` : dialogue fermé. */
  readonly open: string | null;
  readonly onOpen: () => void;
  readonly onClose: () => void;
}) {
  const recipient = Boolean(order.isGift && order.recipientPhone) && !CLOSED.includes(order.status);
  const buyer = !order.customerEmail && Boolean(order.customerPhone);
  if (!buyer && !recipient) {
    return order.customerEmail || order.customerPhone ? null : (
      <p className="min-w-0 text-sm text-muted-foreground lg:col-start-1">
        Aucun moyen de joindre ce client : ni e-mail ni téléphone sur la commande.
      </p>
    );
  }
  return (
    <section aria-labelledby="customer-message" className="min-w-0 space-y-2 self-start rounded-2xl border bg-card p-4 lg:col-start-1">
      <h2 id="customer-message" className="flex items-center gap-2 font-heading text-lg text-primary">
        <MessageCircle aria-hidden className="size-5" />
        Message au client
      </h2>
      <p className="text-sm break-words">
        {recipient
          ? `À ${firstName(order.customerName)}, qui offre, ou ${firstName(order.recipientName || "la personne")}, qui reçoit`
          : `À ${order.customerName}`}
      </p>
      <Button type="button" variant="outline" className="min-h-11 rounded-full" onClick={onOpen}>
        Préparer le message
      </Button>
      {open !== null && <MessageDialog order={order} preferred={open} onClose={onClose} />}
    </section>
  );
}

function MessageDialog({ order, preferred, onClose }: {
  readonly order: Order;
  readonly preferred: string;
  readonly onClose: () => void;
}) {
  const [chosen, setChosen] = useState(preferred);
  const [toRecipient, setToRecipient] = useState(false);
  // Le texte suit l'état de la commande : toujours relu à l'ouverture
  const query = useQuery({
    queryKey: ["order-messages", order.id],
    queryFn: () => ordersService.getMessages(order.id),
    staleTime: 0,
    gcTime: 0,
  });
  const messages = query.data?.messages ?? [];
  const recipient = query.data?.recipient ?? null;
  const gift = toRecipient && recipient ? recipient : null;
  const buyerMessage = messages.find((item) => item.kind === chosen) ?? messages[0];
  const message = gift ? { label: "", blocked: null, text: gift.text } : buyerMessage;
  const phone = (gift?.phone ?? query.data?.phone ?? "").replace(/\D/g, "");
  const money = moneyNow(order);
  const action = nextAction(order);
  const held = [
    ...(gift ? ["Le prix et l’acompte", "Le nom de la personne qui offre"] : []),
    "La note interne",
    "La consigne pour l’atelier",
  ];

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Texte copié");
    } catch {
      toast.error("Copie impossible : sélectionnez le texte à la main");
    }
  }

  return (
    <Dialog open onOpenChange={(next) => { if (!next) onClose(); }}>
      <DialogContent showCloseButton={false} className="max-h-[92dvh] grid-cols-[minmax(0,1fr)] overflow-y-auto bg-herbier-canvas p-5 sm:max-w-[480px]">
        <DialogTitle className="font-heading text-xl text-primary">Message WhatsApp</DialogTitle>
        <DialogDescription className="sr-only">Préparer un message et l’envoyer depuis WhatsApp</DialogDescription>
        <dl className="grid grid-cols-2 gap-3 rounded-xl border bg-card p-3 text-sm">
          <div>
            <dt className="text-muted-foreground">Prochaine action</dt>
            <dd className="font-semibold">{action ?? "Aucune"}</dd>
          </div>
          <div>
            {/* Avant le prix arrêté, le solde est ce qui resterait sur le montant provisoire */}
            <dt className="text-muted-foreground">Solde</dt>
            <dd className="font-semibold tabular-nums">
              {formatPrice(order.status === "DRAFT" ? Math.max(0, order.finalAmount - order.paidAmount) : money.amount)}
            </dd>
          </div>
        </dl>
        {recipient && (
          <div role="group" aria-label="À qui écrire ?" className="grid grid-cols-2 gap-2">
            <button type="button" aria-pressed={!toRecipient} className={chipClass} onClick={() => setToRecipient(false)}>
              {firstName(order.customerName)}, qui offre
            </button>
            <button type="button" aria-pressed={toRecipient} className={chipClass} onClick={() => setToRecipient(true)}>
              {firstName(recipient.name || "la personne")}, qui reçoit
            </button>
          </div>
        )}
        <p className="text-sm">
          <span className="block text-muted-foreground">{gift ? "Reçoit le cadeau" : "Passe la commande"}</span>
          <span className="font-semibold break-words">
            {gift ? `${gift.name || "Nom non indiqué"} · ${gift.phone}` : `${order.customerName} · ${order.customerPhone}`}
          </span>
        </p>
        {query.isPending && <p role="status">Préparation du message…</p>}
        {query.isError && (
          <div role="alert" className="space-y-2">
            <p>Impossible de préparer le message. Vérifiez votre connexion.</p>
            <Button type="button" variant="outline" className="min-h-11 rounded-full" onClick={() => void query.refetch()}>
              Réessayer
            </Button>
          </div>
        )}
        {!gift && messages.length > 1 && (
          <div role="group" aria-label="Message" className="flex flex-wrap gap-2">
            {messages.map((item) => (
              <button key={item.kind} type="button" aria-pressed={item === buyerMessage} onClick={() => setChosen(item.kind)}
                className={chipClass}>
                {item.label}
              </button>
            ))}
          </div>
        )}
        {message?.blocked && (
          <>
            <Notice tone="red">Envoi bloqué. {message.blocked}</Notice>
            <Button asChild variant="outline"><Link href="/settings">Ouvrir les réglages</Link></Button>
          </>
        )}
        {message && !message.blocked && (
          <>
            <p aria-label="Texte du message" className="min-w-0 whitespace-pre-wrap wrap-anywhere rounded-xl bg-teal-soft p-3 text-sm">
              {message.text}
            </p>
            <div className="rounded-xl border border-dashed p-3 text-sm">
              <p className="flex items-center gap-2 font-semibold">
                <Lock aria-hidden className="size-4" /> Gardé hors du message
              </p>
              <ul className="list-disc pl-5">
                {held.map((item) => <li key={item}>{item}</li>)}
              </ul>
            </div>
            <p className="text-sm text-muted-foreground">L’envoi reste à faire dans WhatsApp.</p>
          </>
        )}
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="neutral" className="min-h-11 rounded-full" onClick={onClose}>Fermer</Button>
          {message && !message.blocked && (
            <>
              <Button type="button" variant="outline" className="min-h-11 rounded-full" onClick={() => void copy(message.text)}>
                Copier le texte
              </Button>
              <a href={`https://wa.me/${phone}?text=${encodeURIComponent(message.text)}`} target="_blank" rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center rounded-full bg-primary px-4 text-sm font-medium text-primary-foreground">
                Ouvrir WhatsApp
              </a>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
