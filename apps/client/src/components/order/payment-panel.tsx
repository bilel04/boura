"use client";

import { useState, type FormEvent } from "react";
import { Alert, BORDER, TextField } from "@/components/checkout/fields";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/field";
import { useDeclareTransfer, type PaymentInfo } from "@/hooks/use-payment-info";
import { ApiError } from "@/lib/api/client";
import { formatPrice } from "@/lib/format";
import { cn } from "@/lib/utils";

export const dueLabel = (due: string) =>
  new Intl.DateTimeFormat("fr-FR", { timeZone: "Africa/Tunis", weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit" }).format(new Date(due));

function Account({ label, value }: { readonly label: string; readonly value: string }) {
  const [copied, setCopied] = useState(false);
  const copy = () => navigator.clipboard.writeText(value).then(() => setCopied(true), () => setCopied(false));
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="min-w-0">
        <p className="text-sm text-subtle">{label}</p>
        <p className="font-semibold break-all">{value}</p>
      </div>
      <button type="button" className="min-h-11 shrink-0 px-2 text-brand-dark underline" onClick={copy} aria-label={`Copier : ${label}`}>
        {copied ? "Copié" : "Copier"}
      </button>
    </div>
  );
}

function TransferForm({ orderNumber, token, correcting, onSent }: {
  readonly orderNumber: string;
  readonly token: string;
  readonly correcting: boolean;
  readonly onSent: () => void;
}) {
  const declare = useDeclareTransfer(orderNumber);
  const [service, setService] = useState<"WESTERN_UNION" | "MONEYGRAM">("WESTERN_UNION");
  const [reference, setReference] = useState("");
  const [senderName, setSenderName] = useState("");
  const [country, setCountry] = useState("");
  const [errors, setErrors] = useState<{ reference?: string; senderName?: string }>({});

  const submit = (event: FormEvent) => {
    event.preventDefault();
    // Mêmes règles que l'API
    const found = {
      ...(!/^[A-Za-z0-9][A-Za-z0-9 -]{5,39}$/.test(reference.trim()) && { reference: "Référence : 6 à 40 lettres ou chiffres" }),
      ...(!senderName.trim() && { senderName: "Indiquez le nom de l’expéditeur" }),
    };
    setErrors(found);
    if (Object.keys(found).length) return;
    declare.mutate({ token, service, reference: reference.trim(), senderName: senderName.trim(), country: country.trim() || undefined }, { onSuccess: onSent });
  };

  return (
    <form noValidate onSubmit={submit} className="space-y-4">
      <h2 className="font-semibold">Votre mandat</h2>
      <TextField label="Service">
        {(props) => (
          <Select {...props} name="service" value={service} onChange={(e) => setService(e.target.value as typeof service)}>
            <option value="WESTERN_UNION">Western Union</option>
            <option value="MONEYGRAM">MoneyGram</option>
          </Select>
        )}
      </TextField>
      <TextField label="Référence du mandat" error={errors.reference}>
        {(props) => <Input {...props} name="reference" autoComplete="off" maxLength={40} value={reference} onChange={(e) => setReference(e.target.value)} />}
      </TextField>
      <TextField label="Nom de l’expéditeur" hint="Exactement comme sur le reçu de l’agence." error={errors.senderName}>
        {(props) => <Input {...props} name="senderName" maxLength={100} value={senderName} onChange={(e) => setSenderName(e.target.value)} />}
      </TextField>
      <TextField label="Pays d’envoi (facultatif)">
        {(props) => <Input {...props} name="country" autoComplete="country-name" maxLength={60} value={country} onChange={(e) => setCountry(e.target.value)} />}
      </TextField>
      {declare.isError && (
        <Alert title="La référence n’a pas été envoyée">
          {declare.error instanceof ApiError && declare.error.statusCode > 0 ? declare.error.message : "Vérifiez votre connexion puis réessayez."}
        </Alert>
      )}
      <Button type="submit" className="w-full" disabled={declare.isPending}>
        {declare.isPending ? "Envoi en cours…" : correcting ? "Envoyer la correction" : "Envoyer la référence"}
      </Button>
    </form>
  );
}

/** Ce qu'il reste à faire pour une commande payée d'avance. */
export function PaymentPanel({ orderNumber, token, info, paid, total, shopAddress }: {
  readonly orderNumber: string;
  readonly token: string;
  readonly info: PaymentInfo;
  readonly paid: number;
  readonly total: number;
  readonly shopAddress: string;
}) {
  const [correcting, setCorrecting] = useState(false);
  const transfer = info.choice === "MONEY_TRANSFER";
  const declared = transfer && info.transferStatus === "DECLARED";
  const rejected = transfer && info.transferStatus === "REJECTED";

  return (
    <section className={cn("mb-6 space-y-4 rounded-lg border bg-surface p-4", BORDER)}>
      {rejected && (
        <Alert title="L’agence n’a pas accepté la référence">Vérifiez-la sur votre reçu et envoyez-la de nouveau. Vous avez un nouveau délai.</Alert>
      )}
      {paid > 0 && <p role="status" className="font-semibold"><span className="whitespace-nowrap">{formatPrice(paid)}</span> reçus sur <span className="whitespace-nowrap">{formatPrice(total)}</span></p>}

      {declared ? (
        <div role="status">
          <p className="font-semibold">Référence reçue</p>
          <p className="text-sm">La boutique va retirer l’argent à l’agence. Vous recevrez un e-mail dès que le paiement est confirmé. Votre créneau reste réservé. La référence n’est pas réaffichée.</p>
        </div>
      ) : (
        <>
          <div>
            <p className="text-sm text-subtle">{paid > 0 ? "Reste à recevoir" : info.choice === "SHOP" ? "À payer" : "À recevoir par le bénéficiaire"}</p>
            <p className="text-2xl font-semibold whitespace-nowrap">{formatPrice(info.amountDue)}</p>
            {info.choice !== "SHOP" && <p className="text-sm">Ce montant doit arriver <strong>en dinars et en entier</strong> : le change et les frais sont à votre charge.</p>}
          </div>
          {info.dueAt && <p><strong>Avant</strong> {dueLabel(info.dueAt)} (heure de Tunis)</p>}
          {info.choice === "SHOP" && <p className="whitespace-pre-line">Passez payer à la boutique avec votre numéro de commande :{"\n"}{shopAddress}</p>}
          {info.beneficiary && <Account label="Bénéficiaire" value={info.beneficiary} />}
          {info.rib && <Account label="RIB" value={info.rib} />}
          {info.iban && <Account label="IBAN" value={info.iban} />}
          {info.choice === "BANK_TRANSFER" && <p className="text-sm">Indiquez {orderNumber} en libellé du virement.</p>}
        </>
      )}

      {transfer && (declared && !correcting ? (
        <Button type="button" variant="secondary" className="w-full" onClick={() => setCorrecting(true)}>Corriger la référence</Button>
      ) : (
        <TransferForm orderNumber={orderNumber} token={token} correcting={declared} onSent={() => setCorrecting(false)} />
      ))}
    </section>
  );
}
