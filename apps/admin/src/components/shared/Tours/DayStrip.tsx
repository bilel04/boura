import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import { addDaysTo, capitalize, formatShortDay } from "@/lib/format";
import { cn } from "@/lib/utils";

const month = new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC", month: "short" });

/** ‹ une rangée de jours ›, avec ce qu'il y a à faire chacun d'eux. */
export function DayStrip({ dates, selected, today, counts, unit, onDate }: {
  readonly dates: readonly string[];
  readonly selected: string;
  readonly today: string;
  /** Absent tant que le compte n'est pas connu. */
  readonly counts: ReadonlyMap<string, number>;
  /** Ce que l’on compte, au singulier. */
  readonly unit: string;
  readonly onDate: (date: string) => void;
}) {
  const arrow = "shrink-0 rounded-full max-md:size-9";
  return (
    <div role="group" aria-label="Jour" className="flex items-center gap-1.5 md:gap-2">
      <Button type="button" variant="outline" size="icon" className={arrow} aria-label="Jours précédents"
        onClick={() => onDate(addDaysTo(selected, -dates.length))}>
        <ChevronLeft aria-hidden className="size-5" />
      </Button>
      {dates.map((date) => {
        const [weekday, day] = formatShortDay(date).split(" ");
        const count = counts.get(date);
        return (
          <button key={date} type="button" aria-pressed={date === selected} onClick={() => onDate(date)}
            className="min-w-0 flex-1 cursor-pointer rounded-2xl border bg-card px-1 py-2 text-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring aria-pressed:border-primary aria-pressed:bg-rose">
            <span className="block truncate text-xs text-muted-foreground">
              {date === today ? "Aujourd’hui" : capitalize(weekday.replace(".", ""))}
            </span>
            <span className="block text-lg leading-6 font-bold">{day}</span>
            <span className="block truncate text-xs text-muted-foreground">{capitalize(month.format(new Date(date)))}</span>
            <span className={cn("block truncate text-xs font-semibold", count ? "text-primary" : "text-muted-foreground")}>
              {/* Sous 768 px, le nombre seul tient dans la case */}
              {count === undefined ? "\u00a0" : !count ? "Rien" : (
                <>{count}<span className="max-md:sr-only"> {unit}{count > 1 ? "s" : ""}</span></>
              )}
            </span>
          </button>
        );
      })}
      <Button type="button" variant="outline" size="icon" className={arrow} aria-label="Jours suivants"
        onClick={() => onDate(addDaysTo(selected, dates.length))}>
        <ChevronRight aria-hidden className="size-5" />
      </Button>
    </div>
  );
}

/** Le champ date couvre l'icône : un appui ouvre le calendrier, pour un jour éloigné. */
export function DatePickerButton({ date, onDate }: {
  readonly date: string;
  readonly onDate: (date: string) => void;
}) {
  return (
    <label className="relative grid size-11 shrink-0 place-items-center rounded-full border bg-card focus-within:outline-2 focus-within:outline-ring">
      <CalendarDays aria-hidden className="size-5" />
      <input type="date" aria-label="Choisir une date" className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
        value={date} onClick={(event) => event.currentTarget.showPicker?.()}
        onChange={(event) => event.target.value && onDate(event.target.value)} />
    </label>
  );
}
