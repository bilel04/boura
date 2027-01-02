"use client";

import { Button, buttonVariants } from "@/components/ui/button";
import { phoneHref } from "@/lib/site";
import { cn } from "@/lib/utils";
import { Link2, Phone, RefreshCw, Unlink, WifiOff } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef } from "react";

export type Problem = "offline" | "service" | "link";

const TITLES: Record<Problem, string> = {
  offline: "Vous êtes hors ligne",
  service: "Le suivi ne répond pas",
  link: "Ce lien n’ouvre plus le suivi",
};

export function CallShop({ phone }: { readonly phone: string }) {
  return (
    <a href={phoneHref(phone)} className="inline-flex min-h-11 items-center gap-2 text-brand-dark underline">
      <Phone aria-hidden className="size-4" />Appeler la boutique
    </a>
  );
}

/** Pourquoi le suivi ne s’affiche pas : une panne n’est pas un lien périmé. */
export function TrackingProblem({ kind, orderNumber, phone, onRetry }: {
  readonly kind: Problem;
  readonly orderNumber: string;
  readonly phone: string;
  readonly onRetry: () => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), [kind]);
  const Icon = kind === "link" ? Unlink : WifiOff;
  const number = <strong className="whitespace-nowrap">{orderNumber}</strong>;

  return (
    <div className="space-y-5">
      <Icon aria-hidden className="size-10 text-amber-800" />
      <h1 ref={heading} tabIndex={-1} className="font-heading text-3xl font-semibold text-balance text-brand-dark outline-none">{TITLES[kind]}</h1>
      <p>
        {kind === "offline" && <>Le suivi de {number} revient avec la connexion.</>}
        {kind === "service" && <>Le problème vient de notre service. Votre commande {number} n’est pas modifiée.</>}
        {kind === "link" && "Il a peut-être expiré ou été copié en partie. Ouvrez le dernier e-mail de Boura, ou vérifiez votre commande avec votre adresse."}
      </p>
      {kind !== "link" && (
        <p className="flex gap-3 rounded-lg bg-brand/10 p-4">
          <Link2 aria-hidden className="mt-0.5 size-5 shrink-0 text-brand-dark" />
          Votre lien reste valable. Vous n’aurez pas à saisir votre e-mail.
        </p>
      )}
      {kind === "link" ? (
        <Link href={`/order-verify?orderNumber=${encodeURIComponent(orderNumber)}`} className={cn(buttonVariants(), "w-full")}>Vérifier ma commande</Link>
      ) : (
        <Button type="button" className="w-full" onClick={onRetry}><RefreshCw aria-hidden className="size-4" />Réessayer</Button>
      )}
      <p><CallShop phone={phone} /></p>
    </div>
  );
}
