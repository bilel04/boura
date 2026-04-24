"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  ORDER_STATUS_CONFIG,
  STATUS_TRANSITIONS,
} from "@/lib/order-status.config";
import { useUpdateOrderStatus } from "@/queries/orders";
import { Order, OrderStatus } from "@/types";
import { OrderStatusBadge } from "./StatusBadge";
import { toast } from "sonner";

interface UpdateStatusModalProps {
  readonly order: Order;
  readonly open: boolean;
  readonly onClose: () => void;
}

export function UpdateStatusModal({
  order,
  open,
  onClose,
}: UpdateStatusModalProps) {
  const [selectedStatus, setSelectedStatus] = useState<OrderStatus | null>(
    null,
  );
  const [note, setNote] = useState("");
  const { mutate, isPending } = useUpdateOrderStatus(order.id);

  const availableTransitions = STATUS_TRANSITIONS[order.status];

  const handleSubmit = () => {
    if (!selectedStatus) return;
    mutate(
      { status: selectedStatus, notes: note || undefined },
      {
        onSuccess: () => {
          toast.success("Statut mis à jour avec succès");
          handleClose();
        },
        onError: () => {
          toast.error("Erreur lors de la mise à jour du statut");
        },
      },
    );
  };

  const handleClose = () => {
    setSelectedStatus(null);
    setNote("");
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !v && handleClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Changer le statut</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div>
            <p className="mb-1 text-sm text-muted-foreground">Statut actuel</p>
            <OrderStatusBadge status={order.status} />
          </div>

          {availableTransitions.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Aucun changement de statut disponible pour cette commande.
            </p>
          ) : (
            <>
              <div className="space-y-2">
                <Label>Nouveau statut</Label>
                <div className="flex flex-wrap gap-2">
                  {availableTransitions.map((status) => {
                    const config = ORDER_STATUS_CONFIG[status];
                    const isSelected = selectedStatus === status;
                    return (
                      <button
                        key={status}
                        onClick={() => setSelectedStatus(status)}
                        className={`rounded-lg border-2 px-3 py-2 text-sm font-medium transition-all ${
                          isSelected
                            ? `border-current ${config.bgColor} ${config.textColor}`
                            : "border-transparent bg-muted text-muted-foreground hover:border-border"
                        }`}
                      >
                        {config.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="note">
                  Note{" "}
                  <span className="text-muted-foreground">(optionnel)</span>
                </Label>
                <Textarea
                  id="note"
                  placeholder="Ajouter une note..."
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  rows={3}
                />
              </div>
            </>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={handleClose} disabled={isPending}>
            Annuler
          </Button>
          {availableTransitions.length > 0 && (
            <Button
              onClick={handleSubmit}
              disabled={!selectedStatus || isPending}
            >
              {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Confirmer
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
