"use client";

import { ChevronDown, List, X } from "lucide-react";
import { Dialog } from "radix-ui";
import { useRef, useState } from "react";
import { cn } from "@/lib/utils";

type Entry = { id: string; title: string };

/** Sur téléphone, passé le sommaire : l'article en cours, et le sommaire en panneau. */
export function LegalTocSheet({
  toc,
  current,
  onChoose,
}: {
  toc: Entry[];
  current: string;
  onChoose: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  // Appliqué une fois le panneau fermé : la page ne défile pas tant qu'il est ouvert
  const choice = useRef<string>(null);
  const title = toc.find((entry) => entry.id === current)?.title ?? "Sommaire";

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger className="fixed inset-x-0 top-0 z-40 flex min-h-14 cursor-pointer items-center gap-3 border-b border-border bg-background/95 px-page text-left text-[15px] font-medium shadow-sm backdrop-blur-sm focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand lg:hidden">
        <List aria-hidden className="size-5 shrink-0 text-brand-dark" />
        <span className="sr-only">Sommaire, article en cours : </span>
        <span className="min-w-0 flex-1 truncate">{title}</span>
        <ChevronDown aria-hidden className="size-4 shrink-0" />
      </Dialog.Trigger>

      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 animate-fade-in bg-foreground/60 motion-reduce:animate-none" />
        <Dialog.Content
          aria-describedby={undefined}
          onCloseAutoFocus={(event) => {
            if (!choice.current) return;
            event.preventDefault();
            const id = choice.current;
            choice.current = null;
            onChoose(id);
          }}
          className="fixed inset-x-0 bottom-0 z-50 flex max-h-[90dvh] flex-col rounded-t-3xl bg-background data-[state=open]:animate-in data-[state=open]:slide-in-from-bottom motion-reduce:animate-none!"
        >
          <div className="flex items-center justify-between px-5 pt-4 pb-2">
            <Dialog.Title className="font-heading text-[28px] font-semibold text-brand-dark">Sommaire</Dialog.Title>
            <Dialog.Close
              aria-label="Fermer"
              className="-mr-2 flex size-11 cursor-pointer items-center justify-center rounded-full text-brand-dark"
            >
              <X aria-hidden className="size-6" />
            </Dialog.Close>
          </div>
          <ul className="min-h-0 flex-1 overflow-y-auto px-2 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
            {toc.map((entry) => (
              <li key={entry.id}>
                <a
                  href={`#${entry.id}`}
                  aria-current={entry.id === current ? "true" : undefined}
                  onClick={(event) => {
                    event.preventDefault();
                    choice.current = entry.id;
                    setOpen(false);
                  }}
                  className={cn(
                    "flex min-h-11 items-center rounded-lg px-3 py-1.5 text-muted-foreground",
                    entry.id === current && "bg-brand/10 font-semibold text-brand-dark",
                  )}
                >
                  {entry.title}
                </a>
              </li>
            ))}
          </ul>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
