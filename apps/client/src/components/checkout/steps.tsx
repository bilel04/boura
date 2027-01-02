"use client";

import { OrderTotals } from "@/components/checkout/order-totals";
import { totalOf, type Fee } from "@/lib/checkout/price";
import Link from "next/link";
import type { ReactNode } from "react";
import { Input, Select, Textarea } from "@/components/ui/field";
import type { CartItem } from "@/contexts/cart/types";
import type { DeliveryZone } from "@/hooks/use-delivery-zones";
import type { PaymentOptions } from "@/hooks/use-payment-options";
import { formatPrice } from "@/lib/format";
import { CARD_MAX, giftDelivery, isTunisian, type Draft, type Errors, type PaymentChoice, type Shop, type Step } from "@/lib/checkout/draft";
import { cn } from "@/lib/utils";
import { longDate, OpenDaysCalendar, SlotPicker } from "./calendar";
import { BORDER, ChoiceCard, PhoneField, TextField } from "./fields";

export interface StepProps {
  readonly draft: Draft;
  readonly errors: Errors;
  readonly update: (patch: Partial<Draft>) => void;
}

export interface ShopChoice {
  id: Shop;
  name: string;
  address: string;
}

const ErrorText = ({ children }: { readonly children?: string }) =>
  children ? <p className="text-sm text-red-700">{children}</p> : null;

export function RecipientStep({ draft, errors, update }: StepProps) {
  return (
    <div className="space-y-5">
      <fieldset className="grid gap-2">
        <legend className="mb-2 font-semibold">Pour vous ou pour offrir ?</legend>
        <ChoiceCard name="isGift" value="false" invalid={Boolean(errors.isGift)} checked={draft.isGift === false} onSelect={() => update({ isGift: false })} title="Pour moi">
          Vous recevez ou retirez le bouquet.
        </ChoiceCard>
        <ChoiceCard name="isGift" value="true" checked={draft.isGift === true} onSelect={() => update({ isGift: true })} title="Pour offrir">
          Quelqu’un d’autre le reçoit.
        </ChoiceCard>
        <ErrorText>{errors.isGift}</ErrorText>
      </fieldset>

      {draft.isGift && (
        <>
          <TextField label="Nom de la personne qui reçoit" error={errors.recipientName}>
            {(props) => <Input {...props} name="recipientName" maxLength={100} value={draft.recipientName} onChange={(e) => update({ recipientName: e.target.value })} />}
          </TextField>
          <TextField label="Mot sur la carte (facultatif)" hint={`Encore ${CARD_MAX - draft.cardMessage.length} caractères`}>
            {(props) => <Textarea {...props} name="cardMessage" rows={4} maxLength={CARD_MAX} value={draft.cardMessage} onChange={(e) => update({ cardMessage: e.target.value })} />}
          </TextField>
          {draft.cardMessage.trim() && (
            <figure className="rounded-lg border border-border bg-soft p-4">
              <figcaption className="text-sm text-subtle">Aperçu de la carte</figcaption>
              <p className="font-heading mt-2 text-lg break-words whitespace-pre-line">{draft.cardMessage}</p>
            </figure>
          )}
          <label className="flex min-h-11 items-center gap-3">
            <input type="checkbox" name="cardAnonymous" className="size-5 accent-brand" checked={draft.cardAnonymous} onChange={(e) => update({ cardAnonymous: e.target.checked })} />
            Ne pas dire qui offre
          </label>
        </>
      )}
    </div>
  );
}

export function WhenWhereStep({ draft, errors, update, zones, zonesFailed, shops, quantity, bouquetIds, fee, total }: StepProps & {
  readonly fee: Fee;
  readonly total: number | null;
  readonly zones: DeliveryZone[];
  readonly zonesFailed: boolean;
  readonly shops: ShopChoice[];
  readonly quantity: number;
  readonly bouquetIds: string[];
}) {
  const delivery = draft.deliveryType === "LIVRAISON";
  // Les places sont celles de l'atelier : changer de mode, de zone ou de boutique redemande le créneau
  const place = (patch: Partial<Draft>) => update({ ...patch, slotId: "" });
  // Toujours présent : le changement de montant est annoncé
  const amount = (
    <div aria-live="polite">
      {total !== null && (fee.kind === "zone" || fee.kind === "pickup") && (
        <p className="rounded-lg bg-soft p-3 text-sm font-semibold">
          {fee.kind === "pickup" ? "Retrait sans frais." : fee.price === 0 ? `Livraison à ${fee.zone} gratuite.` : `Livraison à ${fee.zone} : ${formatPrice(fee.price)}.`}{" "}
          Nouveau total : {formatPrice(total)}.
        </p>
      )}
    </div>
  );

  return (
    <div className="space-y-5">
      <fieldset>
        <legend className="mb-2 font-semibold">Quand et où ?</legend>
        <div className="grid grid-cols-2 gap-2">
          <ChoiceCard name="deliveryType" value="LIVRAISON" checked={delivery} onSelect={() => place({ deliveryType: "LIVRAISON" })} title="Livraison" />
          <ChoiceCard name="deliveryType" value="MAGASIN" checked={!delivery} onSelect={() => place({ deliveryType: "MAGASIN" })} title="Retrait" />
        </div>
      </fieldset>

      {delivery ? (
        <>
          <TextField label="Zone de livraison" error={errors.deliveryZone}>
            {(props) => (
              <Select {...props} name="deliveryZone" value={draft.deliveryZone} onChange={(e) => place({ deliveryZone: e.target.value })}>
                <option value="">Choisissez une zone</option>
                {zones.map((zone) => <option key={zone.id} value={zone.name}>{zone.name} — {formatPrice(zone.price)}</option>)}
              </Select>
            )}
          </TextField>
          {zonesFailed && <p role="alert" className="text-sm text-red-700">Les zones de livraison ne se chargent pas. Réessayez dans un instant ou choisissez le retrait.</p>}
          {amount}
          <TextField label="Adresse" error={errors.address}>
            {(props) => <Textarea {...props} name="address" rows={2} autoComplete="street-address" value={draft.address} onChange={(e) => update({ address: e.target.value })} />}
          </TextField>
        </>
      ) : (
        <fieldset className="grid gap-2">
          <legend className="mb-2 font-semibold">Boutique de retrait</legend>
          {shops.map((shop) => (
            <ChoiceCard key={shop.id} name="shop" value={shop.id} checked={draft.shop === shop.id} onSelect={() => place({ shop: shop.id })} title={shop.name}>
              <span className="whitespace-pre-line">{shop.address}</span>
            </ChoiceCard>
          ))}
        </fieldset>
      )}
      {!delivery && amount}

      <TextField label={delivery ? "Repère et consignes (facultatif)" : "Consignes (facultatif)"}>
        {(props) => <Textarea {...props} name="deliveryNotes" rows={2} maxLength={500} value={draft.deliveryNotes} onChange={(e) => update({ deliveryNotes: e.target.value })} />}
      </TextField>

      {giftDelivery(draft) && (
        <TextField label="Téléphone de la personne qui reçoit" hint="Le livreur l’appelle. Aucun prix ne lui est communiqué." error={errors.recipientPhone}>
          {(props) => <Input {...props} name="recipientPhone" type="tel" value={draft.recipientPhone} onChange={(e) => update({ recipientPhone: e.target.value })} />}
        </TextField>
      )}

      <OpenDaysCalendar draft={draft} quantity={quantity} bouquetIds={bouquetIds} error={errors.date} onPick={(date) => update({ date, slotId: "" })} />
      <SlotPicker draft={draft} quantity={quantity} bouquetIds={bouquetIds} error={errors.slotId} onPick={(slotId) => update({ slotId })} />
    </div>
  );
}

export function paymentLabel(choice: PaymentChoice, draft: Draft) {
  const delivery = draft.deliveryType === "LIVRAISON";
  return {
    CASH: delivery ? "Espèces à la livraison" : "Espèces au retrait",
    SHOP: "Paiement en boutique",
    MONEY_TRANSFER: "Mandat Western Union ou MoneyGram",
    BANK_TRANSFER: "Virement bancaire",
  }[choice];
}

const dueLabel = (due: string) =>
  new Intl.DateTimeFormat("fr-FR", { timeZone: "Africa/Tunis", weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit" }).format(new Date(due));

/** Ce qui suit la commande, pour le moyen choisi. */
function NextStep({ choice, draft, options }: { readonly choice: PaymentChoice; readonly draft: Draft; readonly options?: PaymentOptions }) {
  if (choice === "CASH") return <p>Ensuite : la boutique confirme votre commande, vous payez à la remise.</p>;
  if (options?.dueAt === null) {
    return <p role="alert" className="text-red-700">Ce créneau est trop proche pour un paiement d’avance. Choisissez un autre créneau{giftDelivery(draft) ? "." : " ou payez à la remise."}</p>;
  }
  if (!options?.dueAt) return null;
  const before = dueLabel(options.dueAt);
  const todo = {
    MONEY_TRANSFER: "Envoyez le mandat puis saisissez la référence sur la page de suivi",
    BANK_TRANSFER: "Faites le virement avec le RIB affiché sur la page de suivi",
    SHOP: "Passez payer à la boutique",
  }[choice];
  return <p><strong>Ensuite :</strong> votre créneau est réservé. {todo}, avant {before} (heure de Tunis).</p>;
}

export function ContactStep({ draft, errors, update, choices, choice, options, failed }: StepProps & {
  readonly choices: PaymentChoice[];
  readonly choice?: PaymentChoice;
  readonly options?: PaymentOptions;
  readonly failed: boolean;
}) {
  const abroad = Boolean(draft.phone) && !isTunisian(draft.phone);
  const hints: Record<PaymentChoice, string> = {
    CASH: "Rien à payer d’avance.",
    SHOP: draft.deliveryType === "LIVRAISON" ? "Avant la livraison." : "Avant le retrait.",
    MONEY_TRANSFER: "Envoyé depuis une agence, à l’étranger ou en Tunisie.",
    BANK_TRANSFER: "RIB affiché sur la page de suivi.",
  };
  return (
    <div className="space-y-5">
      <h2 className="font-semibold">Vos coordonnées</h2>
      <TextField label="Prénom et nom" error={errors.name}>
        {(props) => <Input {...props} name="name" autoComplete="name" maxLength={100} value={draft.name} onChange={(e) => update({ name: e.target.value })} />}
      </TextField>
      <TextField label="E-mail" hint="Pour recevoir votre lien de suivi." error={errors.email}>
        {(props) => <Input {...props} name="email" type="email" autoComplete="email" value={draft.email} onChange={(e) => update({ email: e.target.value })} />}
      </TextField>
      <PhoneField name="phone" label="Téléphone" value={draft.phone} error={errors.phone} onChange={(phone) => update({ phone })} />

      <fieldset className="grid gap-2">
        <legend className="mb-1 font-semibold">Paiement</legend>
        <p className="text-sm text-subtle">Pas de paiement par carte.</p>
        {!options && (
          <p role={failed ? "alert" : "status"} className={cn("text-sm", failed && "text-red-700")}>
            {failed ? "Les moyens de paiement ne se chargent pas. Vérifiez votre connexion puis continuez." : "Chargement des moyens de paiement…"}
          </p>
        )}
        {options && !choice && <p role="alert" className="text-sm text-red-700">Le moyen choisi n’est plus proposé. Choisissez-en un autre.</p>}
        {choices.map((value) => (
          <ChoiceCard
            key={value}
            name="paymentChoice"
            value={value}
            checked={choice === value}
            onSelect={() => update({ paymentChoice: value })}
            title={paymentLabel(value, draft)}
            badge={value === "MONEY_TRANSFER" && abroad ? "Conseillé depuis l’étranger" : undefined}
          >
            {hints[value]}
          </ChoiceCard>
        ))}
        {giftDelivery(draft) && <p className="text-sm">Pour un cadeau livré, le paiement se fait avant la remise : votre proche n’a rien à régler.</p>}
      </fieldset>
      <div aria-live="polite" className="text-sm">
        {choice && <div className="rounded-lg bg-soft p-4 empty:hidden"><NextStep choice={choice} draft={draft} options={options} /></div>}
      </div>
    </div>
  );
}

function Summary({ title, step, onEdit, children }: { readonly title: string; readonly step: Step; readonly onEdit: (step: Step) => void; readonly children: ReactNode }) {
  return (
    <section className={cn("rounded-lg border bg-surface p-4", BORDER)}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-semibold">{title}</h2>
        <button type="button" className="min-h-11 px-2 text-brand-dark underline" onClick={() => onEdit(step)} aria-label={`Modifier : ${title}`}>Modifier</button>
      </div>
      <div className="text-sm break-words">{children}</div>
    </section>
  );
}

/** Les articles et leur total : à droite sur ordinateur, dans la vérification sur téléphone. */
export function OrderCard({ items, fee, className }: { readonly items: CartItem[]; readonly fee: Fee; readonly className?: string }) {
  return (
    <section className={cn("space-y-3 rounded-lg border bg-surface p-4", BORDER, className)}>
      <h2 className="font-heading text-xl font-semibold text-brand-dark">Votre commande</h2>
      <ul className="space-y-1 text-sm">
        {items.map((item) => (
          <li key={item.id} className="flex flex-wrap justify-between gap-x-3">
            <span className="break-words">{item.name} × {item.quantity}</span>
            <span className="ml-auto whitespace-nowrap">{formatPrice(item.price * item.quantity)}</span>
          </li>
        ))}
      </ul>
      <OrderTotals subtotal={items.reduce((sum, item) => sum + item.price * item.quantity, 0)} fee={fee} />
    </section>
  );
}

/** Ce qui est dû, quand, et ce que l'envoi engage : aucun paiement n'est encore reçu. */
function ToPay({ total, choice, draft, options }: { readonly total: number; readonly choice: PaymentChoice; readonly draft: Draft; readonly options?: PaymentOptions }) {
  const delivery = draft.deliveryType === "LIVRAISON";
  const cash = choice === "CASH";
  const amounts = cash
    ? [["Total", formatPrice(total)], ["À payer maintenant", "Rien"], [delivery ? "À payer à la livraison" : "À payer au retrait", formatPrice(total)]]
    : [["Total", formatPrice(total)], ["À payer avant la remise", formatPrice(total)], ["Reste ensuite", formatPrice(0)]];
  const before = !cash && options?.dueAt ? `, avant ${dueLabel(options.dueAt)} (heure de Tunis)` : "";
  const next = {
    CASH: delivery ? "Vous payez en espèces à la livraison." : "Vous payez en espèces au retrait.",
    SHOP: `Passez payer ${formatPrice(total)} à la boutique${before}.`,
    MONEY_TRANSFER: `Envoyez le mandat de ${formatPrice(total)}${before}, puis saisissez la référence sur la page de suivi.`,
    BANK_TRANSFER: `Faites le virement de ${formatPrice(total)}${before}.`,
  }[choice];

  return (
    <section className="space-y-2">
      <h2 className="font-heading text-xl font-semibold text-brand-dark">Ce que vous payez</h2>
      <dl className={cn("grid divide-y rounded-lg border bg-surface sm:grid-cols-3 sm:divide-x sm:divide-y-0", BORDER)}>
        {amounts.map(([label, value]) => (
          <div key={label} className="flex flex-wrap items-baseline justify-between gap-x-3 p-3 sm:block">
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd className="ml-auto text-lg font-bold whitespace-nowrap text-brand-dark">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="rounded-lg bg-soft p-4 text-sm">
        <p className="font-semibold">Envoyer la commande ne vaut pas paiement</p>
        <p className="mt-1">Une fois envoyée, la commande est enregistrée et votre créneau réservé. {next}</p>
      </div>
    </section>
  );
}

export function ReviewStep({ draft, items, fee, choice, shops, slotLabel, options, accepted, onAccept, onEdit, acceptError }: {
  readonly draft: Draft;
  readonly items: CartItem[];
  readonly fee: Fee;
  readonly choice?: PaymentChoice;
  readonly shops: ShopChoice[];
  readonly slotLabel: string;
  readonly options?: PaymentOptions;
  readonly accepted: boolean;
  readonly onAccept: (accepted: boolean) => void;
  readonly onEdit: (step: Step) => void;
  readonly acceptError?: string;
}) {
  const delivery = draft.deliveryType === "LIVRAISON";
  const total = totalOf(items.reduce((sum, item) => sum + item.price * item.quantity, 0), fee);
  const shop = shops.find((candidate) => candidate.id === draft.shop);
  return (
    <div className="space-y-4">
      <Summary title="Pour qui" step={1} onEdit={onEdit}>
        <p>{draft.isGift ? `Cadeau pour ${draft.recipientName}` : "Pour moi"}</p>
        {draft.isGift && draft.cardMessage.trim() && <p>Carte : « {draft.cardMessage.trim()} »</p>}
        {draft.isGift && draft.cardAnonymous && <p>Sans dire qui offre</p>}
      </Summary>
      <Summary title="Quand et où" step={2} onEdit={onEdit}>
        <p className="first-letter:uppercase">{draft.date && longDate(draft.date)}{slotLabel && `, ${slotLabel}`}</p>
        {delivery ? (
          <p>Livraison à {draft.deliveryZone} · {draft.address}{draft.isGift && ` · ${draft.recipientPhone}`}</p>
        ) : (
          <p>Retrait à {shop ? `${shop.name}, ${shop.address}` : "la boutique choisie"}</p>
        )}
        {draft.deliveryNotes.trim() && <p>{draft.deliveryNotes}</p>}
      </Summary>
      <Summary title="Coordonnées et paiement" step={3} onEdit={onEdit}>
        <p>{draft.name} · {draft.email} · {draft.phone}</p>
        <p>{choice ? paymentLabel(choice, draft) : "Moyen de paiement à choisir"}{choice && choice !== "CASH" && options?.dueAt && `, avant ${dueLabel(options.dueAt)}`}</p>
      </Summary>

      <OrderCard items={items} fee={fee} className="lg:hidden" />
      {total !== null && choice && <ToPay total={total} choice={choice} draft={draft} options={options} />}

      <label className="flex min-h-11 items-center gap-3">
        <input type="checkbox" name="terms" className="size-5 accent-brand" checked={accepted} aria-invalid={Boolean(acceptError)} onChange={(e) => onAccept(e.target.checked)} />
        <span>J’accepte les <Link href="/cgv" target="_blank" className="text-brand-dark underline">conditions générales de vente</Link></span>
      </label>
      <ErrorText>{acceptError}</ErrorText>
    </div>
  );
}
