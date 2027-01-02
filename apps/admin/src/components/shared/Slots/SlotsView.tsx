"use client";

import { Header } from "@/components/shared/Header/Header";
import { Notice } from "@/components/shared/Notice";
import { Segmented } from "@/components/shared/Segmented";
import { useUnsavedForm } from "@/components/shared/Settings/SettingsNavigation";
import { SHOP_LABELS, ShopSelect } from "@/components/shared/ShopSelect";
import { Button } from "@/components/ui/button";
import { formatShortDay, shopToday } from "@/lib/format";
import { useSlots } from "@/queries/slots";
import type { Shop } from "@/types";
import { CalendarDays, Pencil, Repeat } from "lucide-react";
import { useCallback, useRef, useState } from "react";
import { DayView, type DayFailures } from "./DayView";
import { dayName, pendingDays, type SlotDrafts } from "./drafts";
import { WeekView } from "./WeekView";

const weekdayOf = (date: string) => new Date(date).getUTCDay();

function Tab({ icon: Icon, title, scope }: { readonly icon: typeof Repeat; readonly title: string; readonly scope: string }) {
  return (
    <span className="flex items-center gap-2 py-1 text-left">
      <Icon aria-hidden className="size-5 shrink-0" />
      <span>
        <span className="block">{title}</span>
        <span className="block text-xs font-normal">{scope}</span>
      </span>
    </span>
  );
}

export function SlotsView() {
  const [view, setView] = useState<"day" | "week">("day");
  const [shop, setShop] = useState<Shop>("MIDOUN");
  const [date, setDate] = useState(shopToday);
  const [weekday, setWeekday] = useState(() => weekdayOf(shopToday()));
  const [drafts, setDrafts] = useState<SlotDrafts>({});
  const [failures, setFailures] = useState<DayFailures>({});
  const slots = useSlots();
  const pending = pendingDays(slots.data ?? [], drafts);
  const failedDays = [...new Set(Object.keys(failures).map((key) => key.split("|").slice(0, 2).join("|")))]
    .map((key) => {
      const [day, where] = key.split("|") as [string, Shop];
      return { date: day, shop: where, label: `le ${formatShortDay(day)} à ${SHOP_LABELS[where]}` };
    });
  const onFailure = useCallback((key: string, capacity?: number) => setFailures((all) => {
    if (capacity === undefined && !(key in all)) return all;
    const next = { ...all };
    if (capacity === undefined) delete next[key];
    else next[key] = capacity;
    return next;
  }), []);
  const waiting = [...pending, ...failedDays].map((item) => item.label).join(", ");
  const page = useRef<HTMLElement>(null);
  const busy = useRef(false);
  useUnsavedForm({
    dirty: waiting !== "",
    pending: waiting,
    page: true,
    busy,
    close: () => {},
    title: page,
  });
  // Ce qui attend ailleurs qu'à l'écran : une autre boutique, un autre jour, l'autre vue
  const elsewhere = pending.filter((day) => view === "day" || day.shop !== shop || day.weekday !== weekday);
  
  function changeView(next: "day" | "week") {
    if (next === "week" && view === "day") setWeekday(weekdayOf(date));
    setView(next);
  }

  return (
    <>
      <Header title="Créneaux" />
      <main ref={page} tabIndex={-1} className="grid content-start gap-3 bg-herbier-canvas px-4 pt-2 pb-6 outline-none sm:px-6">
        <p className="text-sm text-muted-foreground">Places comptées en bouquets</p>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <Segmented
            label="Vue"
            options={[
              ["day", <Tab key="day" icon={CalendarDays} title="Un jour" scope="Cette date uniquement" />],
              ["week", <Tab key="week" icon={Repeat} title="Semaine type" scope={`Tous les ${dayName(view === "day" ? weekdayOf(date) : weekday)}s`} />],
            ] as const}
            value={view}
            onChange={changeView}
            className="grid grid-cols-2"
            itemClassName="justify-start rounded-2xl px-3"
          />
          <ShopSelect value={shop} onChange={setShop} />
        </div>
        {elsewhere.map((day) => (
          <Notice key={day.label} tone="ochre" icon={Pencil}>
            <span className="block">Non enregistré : {day.label}.</span>
            <Button type="button" variant="neutral" className="mt-2 rounded-full" onClick={() => {
              setShop(day.shop);
              setWeekday(day.weekday);
              setView("week");
              page.current?.focus();
            }}>
              Revenir à {SHOP_LABELS[day.shop]}, {dayName(day.weekday)}
            </Button>
          </Notice>
        ))}
        {failedDays.filter((day) => view !== "day" || day.date !== date || day.shop !== shop).map((day) => (
          <Notice key={day.label} tone="ochre" icon={Pencil}>
            <span className="block">Non enregistré : {day.label}.</span>
            <Button type="button" variant="neutral" className="mt-2 rounded-full" onClick={() => {
              setShop(day.shop);
              setDate(day.date);
              setView("day");
              page.current?.focus();
            }}>
              Revenir au {formatShortDay(day.date)}
            </Button>
          </Notice>
        ))}
        {view === "day" ? (
          <DayView
            shop={shop}
            date={date}
            onDate={setDate}
            onWeek={() => changeView("week")}
            failures={failures}
            onFailure={onFailure}
          />
        ) : (
          <WeekView
            key={shop}
            shop={shop}
            date={date}
            weekday={weekday}
            onWeekday={setWeekday}
            drafts={drafts}
            onDraft={(id, update) => setDrafts((all) => ({ ...all, [id]: update(all[id] ?? {}) }))}
          />
        )}
      </main>
    </>
  );
}
