"use client";

import { Segmented } from "@/components/shared/Segmented";
import { Header } from "@/components/shared/Header/Header";
import { ShopSelect } from "@/components/shared/ShopSelect";
import { shopToday } from "@/lib/format";
import type { Shop } from "@/types";
import { useState } from "react";
import { DayView } from "./DayView";
import { WeekView, type SlotDrafts } from "./WeekView";

const VIEWS = [["day", "Un jour"], ["week", "Semaine type"]] as const;

export function SlotsView() {
  const [view, setView] = useState<(typeof VIEWS)[number][0]>("day");
  const [shop, setShop] = useState<Shop>("MIDOUN");
  const [date, setDate] = useState(shopToday);
  const [weekday, setWeekday] = useState(1);
  const [drafts, setDrafts] = useState<SlotDrafts>({});

  return (
    <>
      <Header title="Créneaux" />
      <main className="grid content-start gap-3 bg-herbier-canvas px-4 pt-2 pb-6 sm:px-6">
        <p className="text-sm text-muted-foreground">Places comptées en bouquets</p>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <Segmented
            label="Vue"
            options={VIEWS}
            value={view}
            onChange={setView}
            className="grid grid-cols-2"
            itemClassName="px-4"
          />
          <ShopSelect value={shop} onChange={setShop} />
        </div>
        {view === "day" ? (
          <DayView
            shop={shop}
            date={date}
            onDate={setDate}
            onWeek={() => {
              setWeekday(new Date(date).getUTCDay());
              setView("week");
            }}
          />
        ) : (
          <WeekView
            key={shop}
            shop={shop}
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
