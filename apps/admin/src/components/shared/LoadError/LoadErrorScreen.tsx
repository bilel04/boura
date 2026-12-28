"use client";

import { Button } from "@/components/ui/button";
import { ChevronDown, CloudOff, Copy, LoaderCircle, TriangleAlert, WifiOff } from "lucide-react";
import Image from "next/image";
import { useEffect, useState } from "react";
import { RETRY_DELAY_SECONDS, SUPPORT_CONTACT } from "./constants";
import { Illustration } from "./Illustration";
import { LOGO } from "./logo";
import type { LoadErrorState, LoadFailure } from "./useLoadFailure";

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-primary-hover";

const CONTENT: Record<LoadErrorState, { title: string; text: string; icon: typeof WifiOff; badge: string }> = {
  offline: {
    title: "Vous êtes hors ligne",
    text: "Vérifiez le Wi-Fi ou les données mobiles. La page reviendra dès que la connexion sera rétablie.",
    icon: WifiOff,
    badge: "bg-card text-mauve",
  },
  unreachable: {
    title: "Impossible de joindre Boura",
    text: "Votre connexion ou notre serveur a un souci. Nous réessayons automatiquement.",
    icon: CloudOff,
    badge: "bg-card text-mauve",
  },
  server: {
    title: "Un problème est survenu de notre côté",
    text: "Réessayez dans quelques minutes. Si cela continue, prévenez le support.",
    icon: TriangleAlert,
    badge: "bg-warning-soft text-warning",
  },
};

/** Secondes avant le prochain essai ; repart de zéro après chaque tentative. */
function useCountdown(running: boolean, onElapsed: () => void) {
  const [left, setLeft] = useState(RETRY_DELAY_SECONDS);
  if (!running && left !== RETRY_DELAY_SECONDS) setLeft(RETRY_DELAY_SECONDS);

  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setLeft((seconds) => seconds - 1), 1000);
    return () => clearInterval(timer);
  }, [running]);

  useEffect(() => {
    if (left <= 0) onElapsed();
  }, [left, onElapsed]);

  return left;
}

function Help() {
  const steps = [
    "Essayez un autre réseau, par exemple les données mobiles.",
    "Redémarrez la box.",
    SUPPORT_CONTACT ? `Prévenez le support : ${SUPPORT_CONTACT}` : "Prévenez le support.",
  ];
  return (
    <details className="group mt-5 w-full border-t border-line pt-1">
      <summary
        className={`flex min-h-11 cursor-pointer list-none items-center justify-center gap-2 rounded-lg text-sm font-semibold text-primary [&::-webkit-details-marker]:hidden ${FOCUS}`}
      >
        Ça ne marche toujours pas ?
        <ChevronDown aria-hidden className="size-4 group-open:rotate-180" />
      </summary>
      <ol className="mt-2 grid gap-3 text-left text-sm text-ink">
        {steps.map((step, index) => (
          <li key={step} className="flex gap-3">
            <span
              aria-hidden
              className="grid size-6 shrink-0 place-items-center rounded-full bg-rose-soft text-xs font-semibold text-mauve"
            >
              {index + 1}
            </span>
            <span className="pt-0.5">{step}</span>
          </li>
        ))}
      </ol>
    </details>
  );
}

function Reference({ value }: { readonly value: string }) {
  const [copied, setCopied] = useState<string>();

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(undefined), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(value);
    } catch {
      // Presse-papiers refusé : la référence reste lisible et sélectionnable
    }
  }

  return (
    <div className="mt-5 flex items-center gap-1 rounded-full border border-line bg-herbier-canvas pl-4 text-sm text-ink">
      <span>
        Référence : <strong className="font-semibold">{value}</strong>
      </span>
      <button
        type="button"
        onClick={copy}
        aria-label="Copier la référence"
        className={`grid h-11 min-w-11 cursor-pointer place-items-center rounded-full px-2 text-primary ${FOCUS}`}
      >
        {copied === value ? <span className="text-xs font-semibold">Copié</span> : <Copy aria-hidden className="size-4" />}
      </button>
      <span aria-live="polite" className="sr-only">
        {copied === value ? "Référence copiée" : ""}
      </span>
    </div>
  );
}

export function LoadErrorScreen({ state, retrying, reference, onRetry }: LoadFailure) {
  const { title, text, icon: Badge, badge } = CONTENT[state];
  const counts = state !== "offline";
  const seconds = useCountdown(counts && !retrying, onRetry);

  return (
    <main
      data-load-error={state}
      className="flex min-h-dvh w-full flex-col items-center justify-center bg-herbier-canvas px-4 py-4"
    >
      <Image
        src={LOGO.src}
        width={LOGO.width}
        height={LOGO.height}
        alt="Boura by Cha"
        unoptimized
        className="mb-4 h-12 w-auto sm:mb-6 sm:h-14"
      />
      <div className="flex w-full max-w-[480px] flex-col items-center rounded-[16px] border border-line bg-card p-5 text-center sm:p-8">
        <div className="relative h-[140px] w-[120px] shrink-0 overflow-hidden rounded-t-[28px] rounded-b-[8px] bg-rose-soft sm:h-[168px] sm:w-[144px]">
          <Illustration name={retrying ? "retrying" : state} />
          <span className={`absolute top-2.5 right-2.5 grid size-7 place-items-center rounded-full ${badge}`}>
            <Badge aria-hidden className="size-4" />
          </span>
        </div>

        <div role="status" className="mt-5 flex flex-col items-center gap-2 sm:mt-6">
          <h1 className="font-heading text-[26px] leading-tight font-medium text-balance text-primary sm:text-[32px]">
            {title}
          </h1>
          <p className="max-w-[380px] text-[15px] leading-6 text-ink-soft sm:text-base">{text}</p>
        </div>

        <Button
          type="button"
          // Pas `disabled` : un essai automatique ferait perdre le focus au clavier
          onClick={retrying ? undefined : onRetry}
          aria-disabled={retrying}
          aria-busy={retrying}
          className={`mt-5 h-12 w-full max-w-[300px] gap-2 rounded-full text-[15px] font-semibold hover:bg-primary-hover focus-visible:border-transparent focus-visible:ring-0 aria-disabled:cursor-default aria-disabled:hover:bg-primary motion-reduce:transition-none ${FOCUS}`}
        >
          {retrying ? (
            <>
              <LoaderCircle aria-hidden className="motion-safe:animate-spin" />
              Connexion en cours…
            </>
          ) : (
            "Réessayer maintenant"
          )}
        </Button>

        {counts && (
          <p className={`mt-2 text-sm text-ink-soft tabular-nums ${retrying ? "invisible" : ""}`}>
            Nouvel essai dans {seconds} s
          </p>
        )}

        {state === "unreachable" && <Help />}
        {state === "server" && (
          <>
            {reference && <Reference value={reference} />}
            {SUPPORT_CONTACT && <p className="mt-2 text-sm text-ink-soft">Support : {SUPPORT_CONTACT}</p>}
          </>
        )}
      </div>
    </main>
  );
}
