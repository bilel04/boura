"use client";

import { FieldError } from "@/components/shared/FieldError";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useEditUnits, useUnits } from "@/queries/inventory";
import { inventoryUnitLabel } from "@/types/inventory";
import { Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";

export function UnitsDialog({ open, onClose }: { readonly open: boolean; readonly onClose: () => void }) {
  const units = useUnits();
  const { add, remove } = useEditUnits();
  const [name, setName] = useState("");
  const pending = add.isPending || remove.isPending;
  const error = add.error ?? remove.error;

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!name.trim() || pending) return;
    remove.reset();
    add.mutate(name.trim(), { onSuccess: () => setName("") });
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogTitle className="font-heading text-xl text-primary">Unités</DialogTitle>
        <DialogDescription>Une unité utilisée par un produit ne peut pas être retirée.</DialogDescription>
        {units.isPending && <p role="status">Chargement…</p>}
        {units.isError && <p role="alert" className="text-destructive">Impossible de charger les unités.</p>}
        <ul className="divide-y">
          {units.data?.map((unit) => (
            <li key={unit} className="flex items-center justify-between gap-3 py-1">
              <span>{inventoryUnitLabel(unit)}</span>
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="size-11 rounded-lg text-destructive"
                aria-label={`Retirer l’unité ${inventoryUnitLabel(unit)}`}
                disabled={pending || units.data.length === 1}
                onClick={() => {
                  add.reset();
                  remove.mutate(unit);
                }}
              >
                <Trash2 aria-hidden className="size-4" />
              </Button>
            </li>
          ))}
        </ul>
        <form onSubmit={submit} className="flex gap-2">
          <Input
            className="min-h-11 border-herbier-field"
            aria-label="Nouvelle unité"
            placeholder="Nouvelle unité (ex : Rouleau)"
            maxLength={20}
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
          <Button type="submit" className="min-h-11 rounded-full" disabled={pending || !name.trim()}>Ajouter</Button>
        </form>
        {error && <FieldError>{error.message}</FieldError>}
      </DialogContent>
    </Dialog>
  );
}
