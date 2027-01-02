"use client";

import { CallShop } from "@/components/order/tracking-problem";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { Input } from "@/components/ui/field";
import { PageShell } from "@/components/ui/page-shell";
import { useVerifyOrder } from "@/hooks/use-orders";
import { useShopInfo } from "@/hooks/use-shop-info";
import { ApiError } from "@/lib/api/client";
import { OrderStatus } from "@/lib/api/types";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { CircleAlert, CircleX, WifiOff } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";

const STATUS_LABELS: Record<OrderStatus, string> = {
  [OrderStatus.DRAFT]: "En cours de préparation avec nous",
  [OrderStatus.PENDING]: "Confirmation en attente",
  [OrderStatus.AWAITING_PAYMENT]: "En attente de paiement",
  [OrderStatus.CONFIRMED]: "Confirmée",
  [OrderStatus.PREPARING]: "En préparation",
  [OrderStatus.READY]: "Prête",
  [OrderStatus.DELIVERED]: "Remise",
  [OrderStatus.CANCELLED]: "Annulée",
};

/** Ce que l’échec veut dire : seule une réponse 4xx met la saisie en cause. */
function failure(error: unknown) {
  const status = error instanceof ApiError ? error.statusCode : 0;
  if (status === 0) return { outage: true, title: "La connexion s’est interrompue", text: "Votre saisie est gardée. Cela ne veut pas dire que la commande est introuvable." };
  if (status === 429) return { outage: true, title: "Trop d’essais", text: "Patientez quelques minutes avant de réessayer. Votre saisie est gardée." };
  if (status >= 500) return { outage: true, title: "La vérification ne répond pas", text: "Le problème vient de notre service. Votre saisie est gardée." };
  return { outage: false, title: "Aucune commande ne correspond", text: "Vérifiez le numéro et l’adresse, puis réessayez." };
}

function Row({ id, label, hint, error, children }: {
  readonly id: string;
  readonly label: string;
  readonly hint?: string;
  readonly error?: string;
  readonly children: React.ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-muted-foreground">{label}</label>
      {children}
      {hint && <p id={`${id}-hint`} className="mt-1 text-sm text-subtle">{hint}</p>}
      {error && (
        <p id={`${id}-error`} className="mt-1 flex gap-1.5 text-sm text-red-700">
          <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />{error}
        </p>
      )}
    </div>
  );
}

export default function OrderVerifyClient() {
  const searchParams = useSearchParams();
  const [orderNumber, setOrderNumber] = useState(searchParams.get("orderNumber") || "");
  const [email, setEmail] = useState("");
  const [errors, setErrors] = useState<{ orderNumber?: string; email?: string }>({});
  const shopInfo = useShopInfo();
  const notice = useRef<HTMLDivElement>(null);
  const { mutate: verifyOrder, data: order, isPending, error, reset } = useVerifyOrder();
  const failed = error ? failure(error) : null;

  useEffect(() => notice.current?.focus(), [order, error]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const found = {
      ...(!orderNumber.trim() && { orderNumber: "Indiquez votre numéro de commande" }),
      ...(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) && { email: "Adresse e-mail invalide. Ex : nom@exemple.com" }),
    };
    setErrors(found);
    const first = Object.keys(found)[0];
    if (first) {
      reset();
      return (event.currentTarget.elements.namedItem(first) as HTMLInputElement).focus();
    }
    verifyOrder({ orderNumber: orderNumber.trim(), email: email.trim() });
  };

  const described = (id: string, invalid: boolean, hint?: boolean) =>
    [hint && `${id}-hint`, invalid && `${id}-error`].filter(Boolean).join(" ") || undefined;

  return (
    <PageShell>
      <Container className="max-w-xl py-6 lg:py-10">
        <h1 className="font-heading text-3xl font-semibold text-balance text-brand-dark lg:text-4xl">Vérifier ma commande</h1>
        <p className="mt-3 mb-6 text-muted-foreground">Saisissez le numéro et l’e-mail utilisés pour commander.</p>

        {order && (
          <div ref={notice} tabIndex={-1} role="status" className="mb-6 space-y-1 rounded-lg bg-brand/10 p-4">
            <h2 className="font-heading text-xl font-semibold text-brand-dark">Commande retrouvée</h2>
            <p className="font-semibold whitespace-nowrap">{order.orderNumber}</p>
            <p>Statut : <strong>{STATUS_LABELS[order.status]}</strong></p>
            {order.deliveryDate && <p>Date prévue : <strong>{formatDate(order.deliveryDate, "EEEE d MMMM")}</strong></p>}
            <p className="text-sm">Le détail et le paiement s’ouvrent avec le lien reçu par e-mail.</p>
          </div>
        )}
        {failed && (
          <div ref={notice} tabIndex={-1} role="alert" className={cn("mb-6 flex gap-3 rounded-lg border-[1.5px] bg-surface p-4", failed.outage ? "border-amber-700" : "border-red-700")}>
            {failed.outage
              ? <WifiOff aria-hidden className="mt-0.5 size-5 shrink-0 text-amber-800" />
              : <CircleX aria-hidden className="mt-0.5 size-5 shrink-0 text-red-700" />}
            <div>
              <p className={cn("font-semibold", !failed.outage && "text-red-700")}>{failed.title}</p>
              <p className="mt-1">{failed.text}</p>
            </div>
          </div>
        )}

        <form noValidate onSubmit={handleSubmit} className="space-y-5 rounded-lg border border-border bg-surface p-4 sm:p-6">
          <Row id="orderNumber" label="Numéro de commande" hint="Exemple : BOU-20270101-000" error={errors.orderNumber}>
            <Input
              id="orderNumber" name="orderNumber" type="text" autoComplete="off" autoCapitalize="characters" className="border-subtle"
              value={orderNumber} onChange={(event) => setOrderNumber(event.target.value)}
              aria-invalid={Boolean(errors.orderNumber)} aria-describedby={described("orderNumber", Boolean(errors.orderNumber), true)}
            />
          </Row>
          <Row id="email" label="E-mail" error={errors.email}>
            <Input
              id="email" name="email" type="email" autoComplete="email" className="border-subtle"
              value={email} onChange={(event) => setEmail(event.target.value)}
              aria-invalid={Boolean(errors.email)} aria-describedby={described("email", Boolean(errors.email))}
            />
          </Row>
          <Button type="submit" className="w-full" disabled={isPending}>
            {isPending ? "Vérification en cours…" : failed?.outage ? "Réessayer" : "Vérifier ma commande"}
          </Button>
        </form>

        <div className="mt-6 rounded-lg bg-soft p-4">
          <h2 className="font-semibold">Où trouver le numéro ?</h2>
          <p className="text-sm">Dans l’e-mail « Nous avons bien reçu votre commande ». Il commence par BOU.</p>
          <CallShop phone={shopInfo.phone} />
        </div>
      </Container>
    </PageShell>
  );
}
