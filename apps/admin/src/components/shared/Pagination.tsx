import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight } from "lucide-react";

/** Pied d'une liste paginée : « 1–8 sur 126 commandes » et les pages voisines. */
export function Pagination({ page, total, pageSize, noun, label, onPageChange }: {
  readonly page: number;
  readonly total: number;
  readonly pageSize: number;
  /** Au singulier : il prend un « s » au pluriel. */
  readonly noun: string;
  readonly label: string;
  readonly onPageChange: (page: number) => void;
}) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const firstPage = Math.max(1, Math.min(page - 1, totalPages - 2));
  const visiblePages = Array.from({ length: Math.min(3, totalPages) }, (_, index) => firstPage + index);

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm text-muted-foreground lg:border-t lg:px-3">
      <p>
        {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, total)} sur {total} {noun}
        {total > 1 ? "s" : ""}
      </p>
      {totalPages > 1 && (
        <nav aria-label={label} className="flex items-center gap-1.5">
          <Button type="button" variant="outline" size="icon" className="size-11" aria-label="Page précédente"
            disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
            <ChevronLeft aria-hidden className="size-4" />
          </Button>
          {visiblePages.map((number) => (
            <Button key={number} type="button" variant="outline" size="icon"
              className="size-11 aria-[current=page]:border-primary aria-[current=page]:bg-[var(--secondary-container)] aria-[current=page]:text-primary"
              aria-label={`Page ${number}`} aria-current={page === number ? "page" : undefined}
              onClick={() => onPageChange(number)}>
              {number}
            </Button>
          ))}
          <Button type="button" variant="outline" size="icon" className="size-11" aria-label="Page suivante"
            disabled={page >= totalPages} onClick={() => onPageChange(page + 1)}>
            <ChevronRight aria-hidden className="size-4" />
          </Button>
        </nav>
      )}
    </div>
  );
}
