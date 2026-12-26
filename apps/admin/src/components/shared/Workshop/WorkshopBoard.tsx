"use client";

import { DayNavigator } from "@/components/shared/DayNavigator";
import { Header } from "@/components/shared/Header/Header";
import { EmptyState, ListError } from "@/components/shared/LoadState";
import { Notice } from "@/components/shared/Notice";
import { Segmented } from "@/components/shared/Segmented";
import { ShopSelect } from "@/components/shared/ShopSelect";
import { AlertDialog, AlertDialogAction, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useNow } from "@/hooks/useNow";
import { useOnline } from "@/hooks/useOnline";
import { useWorkshopSignal } from "@/hooks/useWorkshopSignal";
import { ApiError } from "@/lib/api/axios";
import { formatHour } from "@/lib/format";
import { useCurrentUser } from "@/lib/session";
import { cn } from "@/lib/utils";
import { useWorkshopDay, useWorkshopMove, workshopKeys } from "@/queries/workshop";
import type { Shop, WorkshopOrder } from "@/types";
import { useQueryClient } from "@tanstack/react-query";
import { Check, TriangleAlert, WifiOff } from "lucide-react";
import { useCallback, useState } from "react";
import { PrintArea, reference, type PrintJob } from "./PrintArea";
import { StemsPanel } from "./StemsPanel";
import { shopDay, shopTime, WorkshopActions, WorkshopCard } from "./WorkshopCard";

const COLUMNS = [
  { status: "CONFIRMED", title: "À préparer", done: "À préparer", empty: "Aucun bouquet à préparer" },
  { status: "PREPARING", title: "En cours", done: "En cours", empty: "Aucun bouquet en cours" },
  { status: "READY", title: "Prêt", done: "Prête", empty: "Aucun bouquet prêt" },
] as const;

type Step = (typeof COLUMNS)[number]["status"];

/** Les annulations vues restent masquées sur cet appareil, rechargement compris. */
const SEEN_KEY = "boura.workshop.seen";
function readSeen(): string[] {
  try {
    return JSON.parse(window.localStorage.getItem(SEEN_KEY) ?? "[]") as string[];
  } catch {
    return [];
  }
}

/** Le dernier geste réussi, tant qu'il peut être repris. */
interface LastMove {
  id: string;
  number: string;
  from: Step;
  to: Step;
  /** Le jour et la boutique où il a été fait. */
  context: string;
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
  const context = `${date}|${shop}`;
  const day = useWorkshopDay(date, admin ? shop : undefined);
  const move = useWorkshopMove();
  const online = useOnline();
  const [job, setJob] = useState<PrintJob | null>(null);
  const [tab, setTab] = useState<Step>("CONFIRMED");
  const [last, setLast] = useState<LastMove>();
  const [seen, setSeen] = useState(readSeen);
  const queryClient = useQueryClient();
  const refresh = useCallback(() => void queryClient.invalidateQueries({ queryKey: workshopKeys.all }), [queryClient]);
  useWorkshopSignal(refresh);
  const printed = useCallback(() => setJob(null), []);

  const orders = day.data?.orders ?? [];
  const cancelled = orders.filter((order) => order.status === "CANCELLED" && !seen.includes(order.id));
  const empty = !cancelled.length && !orders.some((order) => order.status !== "CANCELLED");
  // Des commandes à l'écran, mais plus sûres d'être à jour : on lit, on ne touche pas
  const stale = !!day.data && (!online || day.isError);
  const updatedAt = formatHour(shopTime.format(new Date(day.dataUpdatedAt || now)));
  const busy = move.isPending || stale;
  const undoable = last && last.context === context ? last : undefined;
  const failure = move.error;
  // Un refus de l'API se lit tel quel ; le reste est une panne
  const failureMessage = failure instanceof ApiError && failure.statusCode >= 400 && failure.statusCode < 500
    ? failure.message
    : "La commande n’a pas avancé. Vérifiez la connexion puis réessayez.";

  function step(order: WorkshopOrder, offset: 1 | -1) {
    const from = order.status as Step;
    const to = COLUMNS[COLUMNS.findIndex((column) => column.status === from) + offset].status;
    setLast(undefined);
    move.mutate({ id: order.id, from, status: to }, {
      onSuccess: () => setLast({ id: order.id, number: reference(order) ?? "", from, to, context }),
    });
  }

  function undo({ id, from, to }: LastMove) {
    setLast(undefined);
    move.mutate({ id, from: to, status: from });
  }

  function dismiss(id: string) {
    const next = [...seen.slice(-50), id];
    setSeen(next);
    try {
      window.localStorage.setItem(SEEN_KEY, JSON.stringify(next));
    } catch {
      // Sans stockage, l'annulation reste masquée jusqu'au rechargement
    }
  }

  // Au-dessus des onglets sur mobile, en tête de la première colonne ailleurs
  const cancellations = (className: string) => cancelled.length > 0 && (
    <ul aria-label="Commandes annulées" className={cn("space-y-3", className)}>
      {cancelled.map((order) => (
        <li key={order.id}>
          <WorkshopCard order={order} date={date} now={now}>
            <Button type="button" variant="outline" size="lg" className="w-full" onClick={() => dismiss(order.id)}>J’ai vu</Button>
          </WorkshopCard>
        </li>
      ))}
    </ul>
  );

  return (
    <>
      <Header title="Atelier" date={`${date}T12:00:00Z`} />
      <main className={cn("space-y-4 p-4 sm:p-6", undoable && "pb-24 sm:pb-24")}>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-wrap items-end gap-3">
            {admin && <ShopSelect value={shop} onChange={(next) => { setShop(next); setLast(undefined); }} />}
            {day.data && (
              <span className="flex min-h-11 items-center">
                {stale
                  ? <Badge tone="ochre" icon={online ? TriangleAlert : WifiOff}>Mise à jour interrompue</Badge>
                  : <Badge tone="teal" icon={Check}>À jour · {updatedAt}</Badge>}
              </span>
            )}
          </div>
          <DayNavigator date={date} label={date === today ? "Aujourd’hui" : undefined}
            onDate={(next) => { setDate(next === today ? undefined : next); setLast(undefined); }} />
        </div>

        {stale && !online && (
          <Notice tone="ochre" icon={WifiOff}>
            Les commandes affichées datent de {updatedAt}. Les boutons reviennent avec la connexion.
          </Notice>
        )}
        {/* L'appareil est en ligne : c'est l'atelier qui ne répond pas, on peut redemander */}
        {stale && online && (
          <Notice tone="red" action={
            <Button type="button" variant="neutral" disabled={day.isFetching} onClick={() => void day.refetch()}>Réessayer</Button>
          }>
            L’atelier n’a pas pu être actualisé. Les commandes affichées datent de {updatedAt}.
          </Notice>
        )}

        {day.isPending && !online && <Notice tone="ochre" icon={WifiOff}>Hors ligne : ce jour se chargera avec la connexion.</Notice>}
        {day.isPending && online && (
          <div role="status" aria-label="Chargement de l’atelier" className="grid gap-4 md:grid-cols-3">
            <Skeleton className="h-16 rounded-2xl md:col-span-3" />
            {COLUMNS.map((column) => <Skeleton key={column.status} className="h-64 rounded-2xl" />)}
          </div>
        )}
        {day.isError && !day.data && <ListError title="Impossible de charger l’atelier." onRetry={() => void day.refetch()} />}

        {!!day.data?.stems.length && <StemsPanel key={context} stems={day.data.stems} />}

        {day.data && empty && (
          <EmptyState title="Aucune commande ce jour" text="Les bouquets à préparer apparaîtront ici." />
        )}
        {day.data && !empty && (
          <>
            {cancellations("md:hidden")}
            <Segmented label="Colonne" className="md:hidden" itemClassName="flex-1 px-1 whitespace-nowrap"
              options={COLUMNS.map((column) => [column.status, `${column.title} · ${orders.filter((order) => order.status === column.status).length}`] as const)}
              value={tab} onChange={setTab} />
            <div className="grid items-start gap-4 md:grid-cols-3">
              {COLUMNS.map((column, index) => {
                const cards = orders.filter((order) => order.status === column.status);
                return (
                  <section key={column.status} aria-label={column.title}
                    className={cn("space-y-3", tab !== column.status && "max-md:hidden")}>
                    <h2 className="flex items-baseline gap-2 border-b-2 border-rose pb-1 font-heading text-lg text-mauve max-md:sr-only">
                      {column.title} <span className="font-sans text-sm font-semibold">{cards.length}</span>
                    </h2>
                    {index === 0 && cancellations("max-md:hidden")}
                    {!cards.length && !(index === 0 && cancelled.length) && (
                      <p className="rounded-2xl border border-dashed border-input p-6 text-center text-sm text-muted-foreground">{column.empty}</p>
                    )}
                    {cards.map((order) => (
                      <WorkshopCard key={order.id} order={order} date={date} now={now} onPrint={(kind) => setJob({ kind, order })}>
                        <WorkshopActions status={order.status} disabled={busy} onStep={(offset) => step(order, offset)} />
                      </WorkshopCard>
                    ))}
                  </section>
                );
              })}
            </div>
          </>
        )}

        {/* Fixée à l'écran : visible quelle que soit la longueur de la colonne */}
        {undoable && (
          <div role="status" className="fixed inset-x-4 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-10 flex items-center justify-between gap-3 rounded-2xl bg-primary p-3 pl-4 text-sm font-medium text-primary-foreground sm:inset-x-6 lg:left-[17.5rem]">
            <span>n° {undoable.number} marquée « {COLUMNS.find((column) => column.status === undoable.to)!.done} »</span>
            <Button type="button" variant="neutral" disabled={busy} onClick={() => undo(undoable)}>Annuler</Button>
          </div>
        )}
      </main>

      <AlertDialog open={!!failure} onOpenChange={(open) => { if (!open) move.reset(); }}>
        <AlertDialogContent>
          <AlertDialogTitle>Le geste n’a pas été enregistré</AlertDialogTitle>
          <AlertDialogDescription>{failureMessage}</AlertDialogDescription>
          <AlertDialogFooter>
            <AlertDialogAction>Fermer</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      {job && <PrintArea job={job} shop={shop} onDone={printed} />}
    </>
  );
}
