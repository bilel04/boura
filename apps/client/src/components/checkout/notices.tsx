"use client";

import Link from "next/link";
import { CircleAlert, CircleCheck, Clock, WifiOff } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { formatPrice } from "@/lib/format";
import { BORDER } from "./fields";

/** Une information à lire avant de continuer, sans que ce soit une erreur de saisie. */
export function Warning({ title, children }: { readonly title: string; readonly children: ReactNode }) {
  return (
    <div role="status" className="rounded-lg border-[1.5px] border-amber-700 bg-surface p-4">
      <p className="flex items-start gap-2 font-semibold"><Clock aria-hidden className="mt-0.5 size-5 shrink-0 text-amber-800" />{title}</p>
      <div className="mt-1 text-sm">{children}</div>
    </div>
  );
}

const Line = ({ label, children }: { readonly label: string; readonly children: ReactNode }) => (
  <div className="flex flex-wrap justify-between gap-x-4">
    <dt className="text-muted-foreground">{label}</dt>
    <dd className="ml-auto font-semibold">{children}</dd>
  </div>
);

export interface PriceLine {
  label: string;
  before: number;
  after: number;
}

export function PriceChanged({ lines, previousTotal, total }: {
  readonly lines: PriceLine[];
  readonly previousTotal: number | null;
  readonly total: number | null;
}) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => box.current?.focus(), []);

  return (
    <div ref={box} tabIndex={-1} role="alert" className="rounded-lg border-2 border-amber-700 bg-surface p-4">
      <h2 className="font-heading text-xl font-semibold text-brand-dark">Le prix a changé</h2>
      <p className="mt-1 text-sm">La commande n’est pas envoyée. Vérifiez le nouveau total avant de continuer.</p>
      <dl className="mt-3 space-y-1 text-sm">
        {lines.map((line) => (
          <Line key={line.label} label={line.label}>
            <del className="mr-2 font-normal text-muted-foreground"><span className="sr-only">Avant : </span>{formatPrice(line.before)}</del>
            <span className="sr-only">Maintenant : </span>{formatPrice(line.after)}
          </Line>
        ))}
        {previousTotal !== null && <Line label="Ancien total">{formatPrice(previousTotal)}</Line>}
        {total !== null && <Line label="Nouveau total"><span className="text-xl text-brand-dark">{formatPrice(total)}</span></Line>}
      </dl>
      <Link href="/panier" className="mt-2 inline-flex min-h-11 items-center text-brand-dark underline">Modifier mon panier</Link>
    </div>
  );
}

/** Ce qui a été envoyé, gardé tel quel pour vérifier. */
interface Sent {
  total: number;
  when: string;
  clientRequestId: string;
  email: string;
}

export type Outcome = Sent & (
  | { kind: "lost"; checking?: boolean; failure?: string }
  | { kind: "absent" }
  | { kind: "found"; orderNumber: string; token: string }
);

/** L'envoi resté sans réponse : on vérifie avant de renvoyer. */
export function SendOutcome({ outcome, phone, onCheck, onResend, onReview, onTrack }: {
  readonly outcome: Outcome;
  readonly phone: string;
  readonly onCheck: () => void;
  readonly onResend: () => void;
  readonly onReview: () => void;
  readonly onTrack: () => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
    window.scrollTo(0, 0);
  }, [outcome.kind]);

  const Icon = { lost: WifiOff, absent: CircleAlert, found: CircleCheck }[outcome.kind];
  const title = {
    lost: "Nous n’avons pas reçu la réponse",
    absent: "Aucune commande enregistrée",
    found: "Votre commande est bien enregistrée",
  }[outcome.kind];

  return (
    <div className="space-y-5">
      <Icon aria-hidden className={outcome.kind === "found" ? "size-10 text-brand-dark" : "size-10 text-amber-800"} />
      <h1 ref={heading} tabIndex={-1} className="font-heading text-3xl font-semibold text-brand-dark outline-none">{title}</h1>
      <p>
        {outcome.kind === "lost" && "Votre commande est peut-être déjà enregistrée. Vérifions avant de la renvoyer."}
        {outcome.kind === "absent" && "Votre premier envoi n’est pas arrivé. Vous pouvez l’envoyer à nouveau, rien ne sera en double."}
        {outcome.kind === "found" && <>Une seule commande a été créée, sous le numéro <strong className="whitespace-nowrap">{outcome.orderNumber}</strong>.</>}
      </p>
      <dl className={`space-y-2 rounded-lg border bg-surface p-4 ${BORDER}`}>
        <Line label="Total">{formatPrice(outcome.total)}</Line>
        <Line label="Créneau">{outcome.when}</Line>
      </dl>
      {outcome.kind === "lost" && (
        <>
          {outcome.failure && (
            <div role="alert" className="text-sm">
              <p className="text-red-700">{outcome.failure}</p>
              <p>Vous pouvez aussi <a href={`tel:${phone.replace(/\s/g, "")}`} className="text-brand-dark underline">appeler la boutique</a>.</p>
              <button type="button" className="min-h-11 text-brand-dark underline" onClick={onReview}>Relire ma commande</button>
            </div>
          )}
          <Button className="w-full" onClick={onCheck} aria-disabled={outcome.checking}>
            {outcome.checking ? "Vérification…" : "Vérifier ma commande"}
          </Button>
          <p className="text-sm text-muted-foreground">Votre saisie est gardée. Aucun paiement n’a été fait.</p>
        </>
      )}
      {outcome.kind === "absent" && (
        <>
          <Button className="w-full" onClick={onResend}>Envoyer la commande</Button>
          <button type="button" className="min-h-11 text-brand-dark underline" onClick={onReview}>Relire ma commande</button>
        </>
      )}
      {outcome.kind === "found" && <Button className="w-full" onClick={onTrack}>Voir le suivi et le paiement</Button>}
    </div>
  );
}
