"use client";

import { Header } from "@/components/shared/Header/Header";
import { ShopSelect } from "@/components/shared/ShopSelect";
import { Button } from "@/components/ui/button";
import { useWorkshopSignal } from "@/hooks/useWorkshopSignal";
import { ApiError } from "@/lib/api/axios";
import { useCurrentUser } from "@/lib/session";
import { useWorkshopDay, useWorkshopMove, workshopKeys } from "@/queries/workshop";
import type { Shop, WorkshopOrder } from "@/types";
import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useState } from "react";
import { PrintArea, reference, type PrintJob } from "./PrintArea";

const COLUMNS = [
  { status: "CONFIRMED", title: "À préparer", forward: "Commencer", back: null },
  { status: "PREPARING", title: "En cours", forward: "Marquer prêt", back: "Revenir" },
  { status: "READY", title: "Prêt", forward: null, back: "Revenir" },
] as const;

const STEPS = COLUMNS.map((column) => column.status);

const shopDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Tunis" });
const shopTime = new Intl.DateTimeFormat("fr-FR", { timeZone: "Africa/Tunis", hour: "2-digit", minute: "2-digit" });

/** L'écran reste ouvert toute la journée : l'heure avance même quand rien d'autre ne bouge. */
function useNow() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const tick = () => setNow(new Date());
    const timer = setInterval(tick, 30_000);
    // Une tablette qui sort de veille n'attend pas le prochain tour
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, []);
  return now;
}

/** L'heure du créneau est passée et le bouquet n'est pas prêt. */
function isLate(order: WorkshopOrder, now: Date) {
  if (order.status === "READY" || order.status === "CANCELLED") return false;
  const today = shopDay.format(now);
  return order.date < today || (order.date === today && !!order.slotStart && order.slotStart < shopTime.format(now));
}

export function WorkshopBoard() {
  const { data: user } = useCurrentUser();
  const now = useNow();
  const today = shopDay.format(now);
  // Sans jour choisi, l'écran suit aujourd'hui, minuit compris
  const [chosenDate, setDate] = useState<string>();
  const date = chosenDate ?? today;
  const [chosenShop, setShop] = useState<Shop>();
  const admin = user?.role === "ADMIN";
  const shop = chosenShop ?? user?.shop ?? "MIDOUN";
  const day = useWorkshopDay(date, admin ? shop : undefined);
  const move = useWorkshopMove();
  const [job, setJob] = useState<PrintJob | null>(null);
  const queryClient = useQueryClient();
  const refresh = useCallback(() => void queryClient.invalidateQueries({ queryKey: workshopKeys.all }), [queryClient]);
  useWorkshopSignal(refresh);
  const printed = useCallback(() => setJob(null), []);

  const orders = day.data?.orders ?? [];
  const cancelled = orders.filter((order) => order.status === "CANCELLED");
  const failure = move.error;
  // Un refus de l'API se lit tel quel ; le reste est une panne
  const failureMessage = failure instanceof ApiError && failure.statusCode >= 400 && failure.statusCode < 500
    ? failure.message
    : "La commande n’a pas avancé. Vérifiez la connexion puis réessayez.";

  function step(order: WorkshopOrder, offset: 1 | -1) {
    const from = order.status as (typeof STEPS)[number];
    move.mutate({ id: order.id, from, status: STEPS[STEPS.indexOf(from) + offset] });
  }

  return (
    <>
      <Header title="Atelier" />
      <main className="space-y-4 p-4 sm:p-6">
        <div className="flex flex-wrap items-end gap-3">
          <label className="grid gap-1.5 text-sm font-medium">
            Jour
            <input type="date" className="min-h-11 rounded-lg border border-herbier-field bg-background px-3" value={date}
              onChange={(event) => event.target.value && setDate(event.target.value === today ? undefined : event.target.value)} />
          </label>
          {admin && <ShopSelect value={shop} onChange={setShop} />}
        </div>

        {failure && (
          <div role="alert" className="flex flex-wrap items-center gap-3 rounded-lg bg-error-container p-3 text-on-error-container">
            <p className="flex-1">{failureMessage}</p>
            <Button type="button" variant="outline" className="min-h-11 rounded-full" onClick={() => move.reset()}>Fermer</Button>
          </div>
        )}
        {cancelled.length > 0 && (
          <ul aria-label="Commandes annulées" className="space-y-1 rounded-lg border border-destructive p-3 text-destructive">
            {cancelled.map((order) => (
              <li key={order.id}>
                <strong>n° {reference(order)} annulée</strong> : ne la préparez pas
                {" "}({order.lines.map((line) => `${line.name} × ${line.quantity}`).join(", ")}).
              </li>
            ))}
          </ul>
        )}

        {day.isPending && <p role="status">Chargement…</p>}
        {day.isError && (
          <div role="alert" className="space-y-2">
            <p>Impossible de charger l’atelier.</p>
            <Button type="button" className="min-h-11 rounded-full" onClick={() => day.refetch()}>Réessayer</Button>
          </div>
        )}

        {!!day.data?.stems.length && (
          <section aria-labelledby="stems" className="rounded-xl border bg-card p-4">
            <h2 id="stems" className="font-heading text-lg text-primary">Tiges à sortir</h2>
            <ul className="mt-1 grid gap-x-6 text-sm sm:grid-cols-2 lg:grid-cols-3">
              {day.data.stems.map((stem) => (
                <li key={stem.productId} className={`flex justify-between gap-2 py-1 ${stem.missing ? "font-semibold text-destructive" : ""}`}>
                  <span>{stem.name} : {stem.needed}</span>
                  <span>{stem.missing ? `il en manque ${stem.missing}` : `${stem.inStock} en stock`}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {day.data && (
          <div className="grid gap-4 md:grid-cols-3">
            {COLUMNS.map((column) => {
              const cards = orders.filter((order) => order.status === column.status);
              return (
                <section key={column.status} aria-label={column.title} className="space-y-3">
                  <h2 className="font-heading text-lg text-primary">{column.title} · {cards.length}</h2>
                  {!cards.length && <p className="text-sm text-muted-foreground">Rien ici.</p>}
                  {cards.map((order) => (
                    <article key={order.id} aria-label={`Commande ${reference(order)}`} className="space-y-2 rounded-xl border bg-card p-4 text-sm">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <h3 className="font-heading text-lg text-primary">
                          n° {reference(order)}{order.slotStart && ` · avant ${order.slotStart}`}
                        </h3>
                        {isLate(order, now) && <span className="rounded-full bg-error-container px-2 py-0.5 font-semibold text-on-error-container">En retard</span>}
                      </div>
                      <p className="text-muted-foreground">
                        {order.deliveryType === "MAGASIN" ? "Retrait" : "Livraison"}
                        {order.date !== date && ` · du ${order.date.split("-").reverse().join("/")}`}
                      </p>
                      {order.lines.map((line, index) => (
                        <div key={index}>
                          <p className="font-semibold">{line.name} × {line.quantity}</p>
                          <p className="text-muted-foreground">
                            Par bouquet : {line.composition.map((stem) => `${stem.quantity} ${stem.name}`).join(", ")}
                          </p>
                        </div>
                      ))}
                      {order.workshopNote && <p className="rounded-lg bg-muted p-2 font-medium">Consigne : {order.workshopNote}</p>}
                      {order.cardMessage && (
                        <blockquote className="whitespace-pre-wrap break-words border-l-4 border-primary pl-3">
                          {order.recipientName && <span className="block text-muted-foreground">Pour {order.recipientName}</span>}
                          {order.cardMessage}
                          <span className="block text-muted-foreground">
                            {order.signature ? `De la part de ${order.signature}` : "Envoi anonyme"}
                          </span>
                        </blockquote>
                      )}
                      <div className="flex flex-wrap gap-2 pt-1">
                        {column.forward && (
                          <Button type="button" className="min-h-12 flex-1 rounded-full" disabled={move.isPending} onClick={() => step(order, 1)}>
                            {column.forward}
                          </Button>
                        )}
                        {column.back && (
                          <Button type="button" variant="outline" className="min-h-12 rounded-full" disabled={move.isPending} onClick={() => step(order, -1)}>
                            {column.back}
                          </Button>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-x-4">
                        {order.cardMessage && (
                          <button type="button" className="min-h-11 text-primary underline" onClick={() => setJob({ kind: "card", order })}>
                            Imprimer la carte
                          </button>
                        )}
                        <button type="button" className="min-h-11 text-primary underline" onClick={() => setJob({ kind: "sheet", order })}>
                          Imprimer la fiche
                        </button>
                      </div>
                    </article>
                  ))}
                </section>
              );
            })}
          </div>
        )}
      </main>
      {job && <PrintArea job={job} onDone={printed} />}
    </>
  );
}
