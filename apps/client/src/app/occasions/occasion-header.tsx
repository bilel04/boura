import type { CategoryListItem } from '@/hooks/use-categories';
import { formatPrice } from '@/lib/format';
import { occasionTitle } from '@/lib/occasions';
import { OccasionArch } from './occasion-arch';

/** « 18 bouquets · dès 58,000 TND » ; rien sans bouquet, sans prix le nombre seul. */
export function occasionSummary({ bouquetCount, minPrice }: CategoryListItem) {
  if (bouquetCount <= 0) return null;
  const count = `${bouquetCount} bouquet${bouquetCount > 1 ? 's' : ''}`;
  return minPrice != null ? `${count} · dès ${formatPrice(minPrice)}` : count;
}

export function OccasionHeader({ occasion, note }: { occasion: CategoryListItem; note: string }) {
  const summary = occasionSummary(occasion);

  return (
    <div className="flex items-start justify-between gap-5 pt-1 lg:gap-10 lg:pt-5">
      <div className="min-w-0 flex-1">
        <h1 className="font-heading text-[clamp(2.25rem,4.4vw,3.375rem)] leading-[1.05] font-semibold wrap-break-word text-brand-dark">
          {occasionTitle(occasion.name)}
        </h1>
        {occasion.description && (
          <p className="mt-2 max-w-[640px] text-[15px] leading-[1.55] whitespace-pre-line text-pretty text-muted-foreground lg:mt-3 lg:text-[17px]">
            {occasion.description}
          </p>
        )}
        {summary && <p className="mt-3 hidden text-[15px] font-semibold lg:block">{summary}</p>}
        <p className="mt-2 text-sm text-muted-foreground lg:text-[15px]">{note}</p>
      </div>
      {occasion.imageUrl && (
        <OccasionArch
          imageUrl={occasion.imageUrl}
          priority
          sizes="(min-width: 1024px) 220px, 112px"
          className="h-36 w-28 lg:h-64 lg:w-55"
        />
      )}
    </div>
  );
}
