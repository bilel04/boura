import { FieldError } from "@/components/shared/FieldError";
import { Button } from "@/components/ui/button";
import { orderKeys } from "@/queries/orders";
import { workshopService } from "@/services/workshop";
import type { Order } from "@/types";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

/** Ce que lira la fleuriste ; la note interne, elle, reste ici. */
export function WorkshopNote({ order }: { readonly order: Order }) {
  const saved = order.workshopNote ?? "";
  const [note, setNote] = useState(saved);
  // Sans consigne, le champ reste replié : il alourdirait chaque fiche
  const [open, setOpen] = useState(Boolean(saved));
  const queryClient = useQueryClient();
  const save = useMutation({
    mutationFn: () => workshopService.setNote(order.id, note.trim()),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: orderKeys.all });
      toast.success("Consigne enregistrée");
    },
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    save.mutate();
  }

  if (!open) {
    return (
      <Button type="button" variant="link" className="min-h-11 justify-self-start px-0" onClick={() => setOpen(true)}>
        <Plus aria-hidden className="size-4" /> Ajouter une consigne pour l’atelier
      </Button>
    );
  }

  return (
    <form onSubmit={submit} className="grid gap-2 pt-2">
      <label className="grid gap-1.5 font-medium">
        Consigne pour l’atelier
        <textarea autoFocus={!saved} rows={2} maxLength={300} value={note} onChange={(event) => setNote(event.target.value)}
          className="w-full rounded-lg border border-input bg-card px-3 py-2 font-normal" />
      </label>
      {save.isError && <FieldError>{save.error.message}</FieldError>}
      {note.trim() !== saved && (
        <Button type="submit" variant="outline" className="min-h-11 justify-self-start rounded-full" disabled={save.isPending}>
          Enregistrer la consigne
        </Button>
      )}
    </form>
  );
}
