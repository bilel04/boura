import type { CategoryListItem } from '@/hooks/use-categories';
import { occasionHref } from '@/lib/occasions';
import { Flower2 } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useRef } from 'react';

/** Passer d'une occasion à l'autre ; inutile quand il n'y en a qu'une. */
export function OccasionRibbon({ categories, currentId }: { categories: CategoryListItem[]; currentId: string }) {
  const list = useRef<HTMLUListElement>(null);

  // L'occasion en cours vient dans la vue, sans animation ni défilement de la page
  useEffect(() => {
    const ribbon = list.current;
    const current = ribbon?.querySelector('[aria-current="page"]')?.parentElement;
    if (ribbon && current) {
      ribbon.scrollLeft += current.getBoundingClientRect().left - ribbon.getBoundingClientRect().left - 20;
    }
  }, [currentId, categories.length]);

  if (categories.length < 2) return null;

  return (
    <nav aria-label="Autres occasions" className="-mx-5 mt-2 lg:mx-0 lg:mt-3">
      <ul
        ref={list}
        className="flex [scrollbar-width:none] gap-2.5 overflow-x-auto px-5 py-1 lg:flex-wrap lg:px-0"
      >
        {categories.map((category) => (
          <li key={category.id} className="shrink-0">
            <Link
              href={occasionHref(category)}
              aria-current={category.id === currentId ? 'page' : undefined}
              className="flex min-h-11.5 items-center gap-2.5 rounded-full border border-border bg-surface py-1 pr-4 pl-1 text-[15px] font-medium aria-[current=page]:border-brand-dark aria-[current=page]:bg-brand-dark aria-[current=page]:text-white"
            >
              <span className="relative flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-soft text-rose">
                {category.imageUrl ? (
                  <Image src={category.imageUrl} alt="" fill sizes="36px" className="object-cover" />
                ) : (
                  <Flower2 aria-hidden className="size-4" />
                )}
              </span>
              {category.name}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
