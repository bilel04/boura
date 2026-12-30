import { cn } from '@/lib/utils';
import { Flower2 } from 'lucide-react';
import Image from 'next/image';

/** La photo d'une occasion, en arche ; sans photo, la même arche sur fond sable. */
export function OccasionArch({
  imageUrl,
  sizes,
  priority,
  className,
}: {
  imageUrl?: string | null;
  sizes: string;
  priority?: boolean;
  className?: string;
}) {
  return (
    <span className={cn('arch relative flex shrink-0 items-center justify-center overflow-hidden bg-soft text-rose', className)}>
      {imageUrl ? (
        <Image
          src={imageUrl}
          alt=""
          fill
          priority={priority}
          sizes={sizes}
          className="object-cover transition-transform duration-500 group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100"
        />
      ) : (
        <Flower2 aria-hidden className="size-10" />
      )}
    </span>
  );
}
