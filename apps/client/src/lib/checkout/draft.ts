import type { Schemas } from "@boura/api-types";
import { parsePhoneNumberFromString } from "libphonenumber-js/min";

export type PaymentChoice = Schemas["PaymentChoice"];
export type Shop = Schemas["Shop"];
export type Step = 1 | 2 | 3 | 4;

export interface Draft {
  isGift: boolean | null;
  recipientName: string;
  recipientPhone: string;
  cardMessage: string;
  cardAnonymous: boolean;
  deliveryType: "LIVRAISON" | "MAGASIN";
  shop: Shop;
  deliveryZone: string;
  address: string;
  deliveryNotes: string;
  /** AAAA-MM-JJ */
  date: string;
  slotId: string;
  name: string;
  email: string;
  phone: string;
  paymentChoice: PaymentChoice | null;
}

export type Errors = Partial<Record<keyof Draft, string>>;

export const EMPTY_DRAFT: Draft = {
  isGift: null, recipientName: "", recipientPhone: "", cardMessage: "", cardAnonymous: false,
  deliveryType: "LIVRAISON", shop: "MIDOUN", deliveryZone: "", address: "", deliveryNotes: "",
  date: "", slotId: "", name: "", email: "", phone: "", paymentChoice: null,
};

export const CARD_MAX = 300;

interface Saved {
  draft: Draft;
  step: Step;
  /** Gardé avec le brouillon : après un rechargement, le renvoi ne crée pas de seconde commande. */
  clientRequestId: string;
}

const KEY = "boura.checkout";

export const newSaved = (): Saved => ({ draft: EMPTY_DRAFT, step: 1, clientRequestId: crypto.randomUUID() });

/** Le brouillon de cet onglet, ou `null`. Un stockage refusé ou illisible ne bloque pas la commande. */
export function loadSaved(): Saved | null {
  try {
    const saved = JSON.parse(window.sessionStorage.getItem(KEY) ?? "null") as Saved | null;
    if (!saved?.clientRequestId || !saved.draft) return null;
    return { ...saved, draft: { ...EMPTY_DRAFT, ...saved.draft } };
  } catch {
    return null;
  }
}

export function store(saved: Saved | null) {
  try {
    if (saved) window.sessionStorage.setItem(KEY, JSON.stringify(saved));
    else window.sessionStorage.removeItem(KEY);
  } catch {
    // Navigation privée stricte : la saisie reste à l'écran
  }
}

// Mêmes règles que l'API : un numéro sans indicatif est tunisien
export const phoneOf = (value: string) => parsePhoneNumberFromString(value, "TN");
export const isTunisian = (value: string) => phoneOf(value)?.countryCallingCode === "216";

export const giftDelivery = (draft: Draft) => Boolean(draft.isGift) && draft.deliveryType === "LIVRAISON";

/** Les moyens proposés, dans l'ordre d'affichage. Mêmes règles que l'API, qui reste juge. */
export function paymentChoices(draft: Draft, options?: Schemas["PaymentOptionsDto"]): PaymentChoice[] {
  const abroad = Boolean(draft.phone) && !isTunisian(draft.phone);
  const prepaid: PaymentChoice[] = [
    ...(options?.moneyTransfer ? (["MONEY_TRANSFER"] as const) : []),
    ...(options?.bankTransfer ? (["BANK_TRANSFER"] as const) : []),
    "SHOP",
  ];
  if (giftDelivery(draft)) return prepaid;
  return abroad ? [...prepaid, "CASH"] : ["CASH", ...prepaid];
}

export function validate(step: Step, draft: Draft): Errors {
  const errors: Errors = {};
  if (step === 1) {
    if (draft.isGift === null) errors.isGift = "Choisissez pour qui est le bouquet";
    if (draft.isGift && !draft.recipientName.trim()) errors.recipientName = "Indiquez le nom de la personne qui reçoit";
  }
  if (step === 2) {
    if (draft.deliveryType === "LIVRAISON") {
      if (!draft.deliveryZone) errors.deliveryZone = "La zone de livraison est requise";
      if (draft.address.trim().length < 5) errors.address = "Adresse : au moins 5 caractères";
      const recipient = phoneOf(draft.recipientPhone);
      if (draft.isGift && !(recipient?.isValid() && recipient.countryCallingCode === "216")) {
        errors.recipientPhone = "Numéro tunisien à 8 chiffres, par exemple 23 345 678";
      }
    }
    if (!draft.date) errors.date = "Choisissez un jour";
    if (!draft.slotId) errors.slotId = "Choisissez un créneau disponible";
  }
  if (step === 3) {
    if (draft.name.trim().length < 2) errors.name = "Indiquez votre prénom et votre nom";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.email.trim())) errors.email = "Adresse e-mail invalide. Ex : nom@exemple.com";
    if (!phoneOf(draft.phone)?.isValid()) {
      errors.phone = "Numéro invalide. Ex : 23 345 678 ou +33 6 12 34 56 78";
    } else if (draft.deliveryType === "LIVRAISON" && !draft.isGift && !isTunisian(draft.phone)) {
      errors.phone = "Pour une livraison, un numéro tunisien est nécessaire. Sinon, choisissez le retrait ou « Pour offrir ».";
    }
    if (!draft.paymentChoice) errors.paymentChoice = "Choisissez un moyen de paiement";
  }
  return errors;
}
