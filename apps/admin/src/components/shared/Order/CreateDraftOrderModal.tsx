"use client";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { ORDER_SOURCES } from "@/lib/enums";
import { formatDate, formatPrice } from "@/lib/format";
import { useDeliveryZones } from "@/queries/delivery-zones";
import { useCreateDraftOrder, useReservationDeposit } from "@/queries/order-creation";
import { depositSchema, orderSchema, type OrderFormValues } from "@/schemas/order.schema";
import { zodResolver } from "@hookform/resolvers/zod";
import { addDays } from "date-fns";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent, type ReactNode, type RefObject } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

const steps = ["Client et origine", "Date et livraison", "Acompte"];
const sources = { PHONE: "Téléphone", MAGASIN: "En boutique", FACEBOOK: "Facebook", INSTAGRAM: "Instagram" };
const input = "min-h-11 w-full rounded-lg border border-herbier-field bg-background px-3 py-2 text-foreground";

function Field({ label, children, error }: { label: string; children: ReactNode; error?: string }) {
  return (
    <label className="grid gap-1.5 text-sm font-medium">
      {label}{children}
      {error && <span role="alert" className="text-destructive">{error}</span>}
    </label>
  );
}

interface ModalProps {
  open: boolean;
  onClose: () => void;
  triggerRef: RefObject<HTMLButtonElement | null>;
}

export function CreateDraftOrderModal({ open, ...props }: ModalProps) {
  return open ? <Reservation {...props} /> : null;
}

function Reservation({ onClose, triggerRef }: Omit<ModalProps, "open">) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [withDeposit, setWithDeposit] = useState(false);
  const [amount, setAmount] = useState("");
  const [paymentNotes, setPaymentNotes] = useState("");
  const [error, setError] = useState("");
  const [createdId, setCreatedId] = useState("");
  const locked = useRef(false);
  const [busy, setBusy] = useState(false);
  const draft = useCreateDraftOrder();
  const deposit = useReservationDeposit();
  const zones = useDeliveryZones();
  const form = useForm<OrderFormValues>({
    resolver: zodResolver(orderSchema),
    defaultValues: { customerName: "", customerPhone: "", customerEmail: "", orderSource: "PHONE",
      deliveryType: "LIVRAISON", deliveryDate: "", deliveryZone: "", deliveryNotes: "", notes: "" },
  });
  const values = form.watch();
  const errors = form.formState.errors;
  const pickup = values.deliveryType === "MAGASIN";
  const today = formatDate(new Date(), "yyyy-MM-dd");

  function finish(id: string) {
    onClose();
    router.push(`/orders/${id}`);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (locked.current || createdId) return;
    locked.current = true;
    setBusy(true);
    setError("");
    let savedId = "";
    try {
      if (step < 2) {
        const valid = await form.trigger(step === 0
          ? ["customerName", "customerPhone", "customerEmail", "orderSource"]
          : ["deliveryType", "deliveryZone", "deliveryDate"], { shouldFocus: true });
        if (valid) setStep(step + 1);
        return;
      }
      const payment = depositSchema.safeParse({ amount: Number(amount), notes: paymentNotes || undefined });
      if (withDeposit && !payment.success) {
        setError(payment.error.issues[0].message);
        return;
      }
      const order = await draft.mutateAsync({
        customerName: values.customerName, customerPhone: values.customerPhone,
        customerEmail: values.customerEmail || undefined, orderSource: values.orderSource,
        deliveryDate: values.deliveryDate, deliveryType: values.deliveryType,
        deliveryZone: pickup ? undefined : values.deliveryZone,
        deliveryNotes: values.deliveryNotes || undefined, notes: values.notes || undefined,
      });
      savedId = order.id;
      setCreatedId(order.id);
      if (withDeposit && payment.success) {
        await deposit.mutateAsync({ orderId: order.id, dto: payment.data });
      }
      toast.success(`Réservation ${order.orderNumber} créée`);
      finish(order.id);
    } catch {
      setError(savedId
        ? "Réservation créée. Vérifiez l’acompte dans la fiche avant tout nouvel encaissement."
        : "La création n’a pas pu être confirmée. Vérifiez la liste des commandes avant de réessayer.");
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }

  function close() {
    if (!locked.current) {
      if (createdId) finish(createdId);
      else onClose();
    }
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open) close(); }}>
      <DialogContent restoreFocusTo={triggerRef} showCloseButton={false} className="max-h-[92dvh] overflow-y-auto bg-herbier-canvas p-5 sm:max-w-3xl sm:p-7">
        <header className="flex items-start justify-between gap-3">
          <div>
            <DialogTitle className="text-2xl text-primary">Nouvelle réservation</DialogTitle>
            <DialogDescription>Étape {step + 1} sur 3 · {steps[step]}</DialogDescription>
          </div>
          <Button variant="ghost" className="min-h-11" disabled={busy} onClick={close}>Fermer</Button>
        </header>
        <ol className="grid grid-cols-3 gap-2">
          {steps.map((label, i) => <li key={label} aria-current={step === i ? "step" : undefined}
            className={`border-t-2 pt-2 text-xs ${i <= step ? "border-primary font-semibold text-primary" : "border-border text-muted-foreground"}`}>
            {i + 1}. {label}
          </li>)}
        </ol>
        <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_13rem]">
          <form onSubmit={submit} className="min-w-0 space-y-4">
            <fieldset disabled={busy || Boolean(createdId)} className="grid gap-4">
              <legend className="sr-only">{steps[step]}</legend>
              {step === 0 && <>
                <Field label="Nom complet" error={errors.customerName?.message}><input className={input} autoComplete="name" {...form.register("customerName")} /></Field>
                <Field label="Téléphone" error={errors.customerPhone?.message}><input className={input} type="tel" autoComplete="tel" {...form.register("customerPhone")} /></Field>
                <Field label="E-mail (facultatif)" error={errors.customerEmail?.message}><input className={input} type="email" {...form.register("customerEmail")} /></Field>
                <Field label="Origine"><select className={input} {...form.register("orderSource")}>{ORDER_SOURCES.map(src => <option key={src} value={src}>{sources[src]}</option>)}</select></Field>
              </>}
              {step === 1 && <>
                <Field label="Mode de remise"><select className={input} {...form.register("deliveryType")}>
                  <option value="LIVRAISON">Livraison</option><option value="MAGASIN">Retrait en magasin</option>
                </select></Field>
                {pickup ? <p>Retrait en magasin sans frais de livraison.</p> :
                  <Field label="Zone de livraison" error={errors.deliveryZone?.message}>
                    <select className={input} {...form.register("deliveryZone")}>
                      <option value="">Sélectionner une zone</option>
                      {zones.data?.map(zone => <option key={zone.id} value={zone.name}>{zone.name} · {formatPrice(zone.price)}</option>)}
                    </select>
                  </Field>}
                {!pickup && zones.isError && <Button type="button" variant="outline" onClick={() => zones.refetch()}>Recharger les zones</Button>}
                <Field label="Date prévue" error={errors.deliveryDate?.message}><input className={input} type="date" min={today} {...form.register("deliveryDate")} /></Field>
                <div className="flex gap-2">{["Aujourd’hui", "Demain"].map((label, i) =>
                  <Button type="button" variant="outline" className="min-h-11" key={label} onClick={() => form.setValue("deliveryDate", formatDate(addDays(new Date(), i), "yyyy-MM-dd"), { shouldValidate: true })}>{label}</Button>)}</div>
                <Field label="Notes de livraison (facultatif)"><input className={input} {...form.register("deliveryNotes")} /></Field>
                <Field label="Notes internes (facultatif)"><textarea className={input} {...form.register("notes")} /></Field>
              </>}
              {step === 2 && <>
                <label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={withDeposit} onChange={e => setWithDeposit(e.target.checked)} />Enregistrer un acompte en espèces</label>
                {withDeposit && <>
                  <Field label="Montant (TND)"><input type="number" required min="0.010" step="0.010" className={input} value={amount} onChange={e => setAmount(e.target.value)} /></Field>
                  <Field label="Note d’encaissement (facultatif)"><input className={input} value={paymentNotes} onChange={e => setPaymentNotes(e.target.value)} /></Field>
                </>}
              </>}
            </fieldset>
            {error && <p role="alert" className="text-destructive">{error}</p>}
            <div className="flex flex-wrap justify-end gap-2 border-t pt-4">
              {step > 0 && !createdId && <Button type="button" variant="outline" className="min-h-11" disabled={busy} onClick={() => { setError(""); setStep(step - 1); }}>Retour</Button>}
              {createdId && !busy
                ? <Button type="button" className="min-h-11" onClick={() => finish(createdId)}>Ouvrir la fiche</Button>
                : <Button type="submit" className="min-h-11" disabled={busy}>{busy ? "En cours…" : step === 2 ? "Créer la réservation" : "Continuer"}</Button>}
            </div>
          </form>
          <aside className="h-fit space-y-3 rounded-xl border bg-card p-4">
            <h3 className="font-heading text-xl text-primary">Réservation</h3>
            <p className="break-words">{[values.customerName, values.customerPhone, sources[values.orderSource]].filter(Boolean).join(" · ")}</p>
            {values.deliveryDate && <p>{pickup ? "Retrait en magasin" : "Livraison"} · {formatDate(values.deliveryDate + "T12:00:00")}</p>}
            <p>Bouquets à choisir à la confirmation</p>
            {step === 2 && <p>Acompte · {formatPrice(withDeposit ? Number(amount) : 0)}</p>}
          </aside>
        </div>
      </DialogContent>
    </Dialog>
  );
}
