"use client";

import { cn } from "@/lib/utils";
import { ArrowUpDown, Check, ChevronDown } from "lucide-react";
import { Select } from "radix-ui";

interface SortSelectProps<T extends string> {
  value: T;
  onValueChange: (value: T) => void;
  options: readonly { value: T; label: string }[];
  label: string;
  className?: string;
}

/**
 * A pill that opens a small card of choices, in the style of the search bar.
 * Built on Radix Select: keyboard, type-ahead and screen readers come with it.
 */
export function SortSelect<T extends string>({
  value,
  onValueChange,
  options,
  label,
  className,
}: SortSelectProps<T>) {
  return (
    <Select.Root value={value} onValueChange={(next) => onValueChange(next as T)}>
      <Select.Trigger
        aria-label={label}
        className={cn(
          "group flex h-12 min-w-52 cursor-pointer items-center gap-2.5 rounded-full border-[1.5px] border-border bg-surface px-4.5 text-[15px] font-medium text-foreground outline-none transition-colors hover:border-brand/60 focus-visible:border-brand data-[state=open]:border-brand",
          className,
        )}
      >
        <ArrowUpDown aria-hidden className="size-4 shrink-0 text-subtle" />
        <span className="flex-1 text-left">
          <Select.Value />
        </span>
        <ChevronDown
          aria-hidden
          className="size-4 shrink-0 text-subtle transition-transform duration-200 group-data-[state=open]:rotate-180 motion-reduce:transition-none"
        />
      </Select.Trigger>

      <Select.Portal>
        <Select.Content
          position="popper"
          sideOffset={8}
          align="end"
          className="z-50 w-(--radix-select-trigger-width) min-w-52 origin-(--radix-select-content-transform-origin) animate-fade-in-scale rounded-2xl border border-border bg-surface p-1.5 shadow-xl animation-duration-[180ms] motion-reduce:animate-none"
        >
          <Select.Viewport>
            {options.map((option) => (
              <Select.Item
                key={option.value}
                value={option.value}
                className="relative flex cursor-pointer items-center rounded-xl py-2.5 pr-9 pl-3.5 text-[15px] outline-none select-none data-[highlighted]:bg-soft data-[state=checked]:font-semibold data-[state=checked]:text-brand-dark"
              >
                <Select.ItemText>{option.label}</Select.ItemText>
                <Select.ItemIndicator className="absolute right-3">
                  <Check aria-hidden className="size-4" />
                </Select.ItemIndicator>
              </Select.Item>
            ))}
          </Select.Viewport>
        </Select.Content>
      </Select.Portal>
    </Select.Root>
  );
}
