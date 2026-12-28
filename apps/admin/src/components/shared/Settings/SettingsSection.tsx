import { cn } from "@/lib/utils";
import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";

/**
 * Sur téléphone, des sections repliées avec leur résumé ; sur grand écran, la
 * section choisie dans le menu de gauche. Les champs restent montés : rien ne se
 * perd en repliant.
 */
export function SettingsSection({ id, title, summary, open, current, split, onToggle, children }: {
  readonly id: string;
  readonly title: string;
  readonly summary: string;
  readonly open: boolean;
  readonly current: boolean;
  /** Sur grand écran, la section est faite de plusieurs cartes et n’en est pas une. */
  readonly split?: boolean;
  readonly onToggle: () => void;
  readonly children: ReactNode;
}) {
  return (
    <section
      id={`settings-${id}`}
      tabIndex={-1}
      aria-label={title}
      className={cn(
        "scroll-mt-4 rounded-xl border bg-card",
        split ? "lg:border-0 lg:bg-transparent" : "lg:rounded-2xl",
        !current && "lg:hidden",
      )}
    >
      <h2 className="lg:hidden">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={`settings-${id}-content`}
          className="flex min-h-14 w-full items-center justify-between gap-3 rounded-xl px-4 py-3 text-left"
          onClick={onToggle}
        >
          <span className="min-w-0">
            <span className="block font-heading text-xl text-primary">{title}</span>
            <span className="block break-words text-sm text-muted-foreground">{summary}</span>
          </span>
          <ChevronDown aria-hidden className={cn("size-5 shrink-0 text-primary", open && "rotate-180")} />
        </button>
      </h2>
      {!split && <h2 className="hidden px-6 pt-6 font-heading text-xl text-primary lg:block">{title}</h2>}
      <div
        id={`settings-${id}-content`}
        className={cn(
          "space-y-4 px-4 pb-4",
          split ? "lg:p-0" : "lg:px-6 lg:pt-4 lg:pb-6",
          !open && "hidden",
          current ? "lg:block" : "lg:hidden",
        )}
      >
        {children}
      </div>
    </section>
  );
}
