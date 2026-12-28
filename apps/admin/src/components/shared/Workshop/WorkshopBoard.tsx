"use client";

import { Header } from "@/components/shared/Header/Header";
import { EmptyState, ListError } from "@/components/shared/LoadState";
import { Notice } from "@/components/shared/Notice";
import { Segmented } from "@/components/shared/Segmented";
import { SHOP_LABELS, ShopSelect } from "@/components/shared/ShopSelect";
import { DatePickerButton, DayStrip } from "@/components/shared/Tours/DayStrip";
import { AlertDialog, AlertDialogAction, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { useNow } from "@/hooks/useNow";
import { useOnline } from "@/hooks/useOnline";
import { useWorkshopSignal } from "@/hooks/useWorkshopSignal";
import { ApiError } from "@/lib/api/axios";
import { addDaysTo, formatHour } from "@/lib/format";
import { useCurrentUser } from "@/lib/session";
import { cn } from "@/lib/utils";
import { useWorkshopDay, useWorkshopDays, useWorkshopMove, workshopKeys } from "@/queries/workshop";
import type { Shop, WorkshopOrder } from "@/types";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowRight, CalendarDays, Check, TriangleAlert, WifiOff } from "lucide-react";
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

const longDay = new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" });
const dayName = (date: string) => longDay.format(new Date(date));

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
  // La bande part d'aujourd'hui et avance d'autant de jours qu'elle en montre
  const size = useMediaQuery("(min-width: 768px)") ? 7 : 4;
  const offset = Math.round((Date.parse(date) - Date.parse(today)) / 86_400_000);
  const from = addDaysTo(today, Math.floor(offset / size) * size);
  const dates = Array.from({ length: size }, (_, index) => addDaysTo(from, index));
  const week = useWorkshopDays(from, admin ? shop : undefined);
  const counts = new Map(week.data?.map((item) => [item.date, item.orders]));
  const next = week.data?.find((item) => item.date > date && item.orders > 0);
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

  function pick(value: string) {
    setDate(value === today ? undefined : value);
    setLast(undefined);
  }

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
          <div className="flex min-h-11 items-center">
            {day.data && (stale
              ? <Badge tone="ochre" icon={online ? TriangleAlert : WifiOff}>Mise à jour interrompue</Badge>
              : <Badge tone="teal" icon={Check}>À jour · {updatedAt}</Badge>)}
          </div>
          <div className="flex items-end gap-2 max-sm:w-full">
            <DatePickerButton date={date} onDate={pick} />
            {admin && (
              <div className="min-w-0 flex-1 sm:w-64"><ShopSelect value={shop} onChange={(next) => { setShop(next); setLast(undefined); }} /></div>
            )}
          </div>
        </div>
        <DayStrip dates={dates} selected={date} today={today} counts={counts} unit="commande" onDate={pick} />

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
          <EmptyState
            title={`Aucune commande ${date === today ? "aujourd’hui" : dayName(date)} à ${SHOP_LABELS[day.data.shop]}`}
            text={next
              ? `Prochaine : ${dayName(next.date)}${next.start ? `, à partir de ${formatHour(next.start)}` : ""}.`
              : "Les bouquets à préparer apparaîtront ici."}
            icon={CalendarDays}
          >
            {next && (
              <Button type="button" className="rounded-full" onClick={() => pick(next.date)}>
                Voir {dayName(next.date)} · {next.orders} commande{next.orders > 1 ? "s" : ""}
                <ArrowRight aria-hidden className="size-4" />
              </Button>
            )}
          </EmptyState>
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
          <div role="status" className="animate-in fade-in slide-in-from-bottom-4 duration-300 motion-reduce:animate-none fixed inset-x-4 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-10 flex items-center justify-between gap-3 rounded-2xl bg-primary p-3 pl-4 text-sm font-medium text-primary-foreground sm:inset-x-6 lg:left-[17.5rem]">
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
