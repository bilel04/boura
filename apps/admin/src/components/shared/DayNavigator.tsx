import { ChevronLeft, ChevronRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import { addDaysTo, capitalize, formatShortDay } from "@/lib/format";

/** ‹ date › : un jour à la fois, ou un jour éloigné par le calendrier. */
export function DayNavigator({ date, label, onDate }: {
  readonly date: string;
  /** À la place de la date : « Aujourd’hui ». */
  readonly label?: string;
  readonly onDate: (date: string) => void;
}) {
  return (
    <div className="flex items-center gap-2">
      <Button type="button" variant="outline" size="icon" className="rounded-full" aria-label="Jour précédent" onClick={() => onDate(addDaysTo(date, -1))}>
        <ChevronLeft aria-hidden className="size-5" />
      </Button>
      {/* Le champ date couvre le libellé : un appui ouvre le calendrier, pour un jour éloigné */}
      <label className="relative min-h-11 min-w-36 flex-1 content-center rounded-full border bg-card px-4 text-center font-semibold focus-within:outline-2 focus-within:outline-ring sm:max-w-56">
        <span aria-hidden>{label ?? capitalize(formatShortDay(date))}</span>
        <input
          type="date"
          aria-label="Choisir une date"
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          value={date}
          onClick={(event) => event.currentTarget.showPicker?.()}
          onChange={(event) => event.target.value && onDate(event.target.value)}
        />
      </label>
      <Button type="button" variant="outline" size="icon" className="rounded-full" aria-label="Jour suivant" onClick={() => onDate(addDaysTo(date, 1))}>
        <ChevronRight aria-hidden className="size-5" />
      </Button>
    </div>
  );
}
