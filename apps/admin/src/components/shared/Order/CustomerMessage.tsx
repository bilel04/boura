"use client";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { ordersService } from "@/services/orders";
import type { Order } from "@/types";
import { useQuery } from "@tanstack/react-query";
import { MessageCircle } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";

/**
 * Le client sans e-mail ne reçoit rien tout seul : le texte est prêt, et l'envoi
 * reste à faire dans WhatsApp. Aucune trace n'est gardée, l'admin ne peut pas la connaître.
 */
export function CustomerMessage({ order, open, onOpen, onClose }: {
  readonly order: Order;
  /** Le message à montrer d'abord ; `null` : dialogue fermé. */
  readonly open: string | null;
  readonly onOpen: () => void;
  readonly onClose: () => void;
}) {
  if (order.customerEmail) return null;
  if (!order.customerPhone) {
    return (
      <p className="mt-2 text-sm text-muted-foreground">
        Aucun moyen de joindre ce client : ni e-mail ni téléphone sur la commande.
      </p>
    );
  }
  return (
    <div className="mt-2">
      <Button type="button" variant="outline" className="min-h-11 rounded-full" onClick={onOpen}>
        <MessageCircle aria-hidden className="size-4" />
        Prévenir sur WhatsApp
      </Button>
      {open !== null && <MessageDialog order={order} preferred={open} onClose={onClose} />}
    </div>
  );
}

function MessageDialog({ order, preferred, onClose }: {
  readonly order: Order;
  readonly preferred: string;
  readonly onClose: () => void;
}) {
  const [chosen, setChosen] = useState(preferred);
  // Le texte suit l'état de la commande : toujours relu à l'ouverture
  const query = useQuery({
    queryKey: ["order-messages", order.id],
    queryFn: () => ordersService.getMessages(order.id),
    staleTime: 0,
    gcTime: 0,
  });
  const messages = query.data?.messages ?? [];
  const message = messages.find((item) => item.kind === chosen) ?? messages[0];
  const phone = (query.data?.phone ?? "").replace(/\D/g, "");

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
      <DialogContent showCloseButton={false} className="max-h-[92dvh] overflow-y-auto bg-herbier-canvas p-5 sm:max-w-[480px]">
        <DialogTitle className="font-heading text-xl text-primary">Message WhatsApp</DialogTitle>
        <DialogDescription>À {order.customerName} · {order.customerPhone}</DialogDescription>
        {query.isPending && <p role="status">Préparation du message…</p>}
        {query.isError && (
          <div role="alert" className="space-y-2">
            <p>Impossible de préparer le message. Vérifiez votre connexion.</p>
            <Button type="button" variant="outline" className="min-h-11 rounded-full" onClick={() => void query.refetch()}>
              Réessayer
            </Button>
          </div>
        )}
        {messages.length > 1 && (
          <div role="group" aria-label="Message" className="flex flex-wrap gap-2">
            {messages.map((item) => (
              <button key={item.kind} type="button" aria-pressed={item === message} onClick={() => setChosen(item.kind)}
                className="min-h-11 rounded-full border border-herbier-field px-3 aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground">
                {item.label}
              </button>
            ))}
          </div>
        )}
        {message?.blocked && (
          <div role="alert" className="space-y-1 text-sm text-destructive">
            <p>Envoi bloqué. {message.blocked}</p>
            <Link href="/settings" className="inline-flex min-h-11 items-center underline">Ouvrir les réglages</Link>
          </div>
        )}
        {message && !message.blocked && (
          <>
            <p aria-label="Texte du message" className="whitespace-pre-wrap break-words rounded-xl border bg-card p-3 text-sm">
              {message.text}
            </p>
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
