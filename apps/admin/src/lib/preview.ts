import { getCompareAtPrice, isNewBouquet } from "@boura/storefront/bouquet";
import type { BouquetViewData } from "@boura/storefront/bouquet-view";
import { BOUQUET_STATUS_CONFIG } from "@/types/bouquet";
import type { Bouquet, BouquetStatus } from "@/types/bouquet";

/** Ce que l'aperçu reçoit d'une fiche enregistrée ou d'une saisie en cours. */
export interface PreviewSource {
  name: string;
  description: string;
  status: BouquetStatus;
  /** Prix saisi ; absent : il se calcule avec la composition. */
  price?: number | null;
  compareAtPrice?: number | null;
  badge?: string | null;
  isFeatured: boolean;
  sameDayDelivery: boolean;
  categoryId: string;
  colorIds: string[];
  compositions: { id: string; quantity: number; name: string; unitPrice: number }[];
  images: string[];
  photoPending: boolean;
  /** Absent : le bouquet n'est pas encore créé. */
  createdAt?: string;
  /** Catégorie et couleurs du bouquet ouvert, si les listes ne les ont plus. */
  known?: {
    category?: { id: string; name: string } | null;
    colors?: { id: string; name: string; hex: string }[];
  };
}

/** Listes et réglages nécessaires pour montrer la fiche comme le site. */
export interface PreviewContext {
  categories: { id: string; name: string }[];
  colors: { id: string; name: string; hex: string }[];
  newBadgeDays?: number;
  sameDayCutoffHour?: number;
  phone: string;
  now: Date;
}

/** Ce qui passe à la page d'aperçu par `postMessage`. */
export interface PreviewData {
  bouquet: BouquetViewData;
  compareAtPrice?: number;
  images: string[];
  status: BouquetStatus;
  phone: string;
}

export const PREVIEW_CHANNEL = "boura-preview";

export type PreviewView = "detail" | "card";

export type ToPreview = { channel: typeof PREVIEW_CHANNEL; type: "show"; data: PreviewData; view: PreviewView };
export type FromPreview = { channel: typeof PREVIEW_CHANNEL; type: "ready" | "escape" | "inactive" };

export function savedSource(bouquet: Bouquet): PreviewSource {
  return {
    name: bouquet.name,
    description: bouquet.description,
    status: bouquet.status,
    price: bouquet.price,
    compareAtPrice: bouquet.compareAtPrice,
    badge: bouquet.badge,
    isFeatured: bouquet.isFeatured === true,
    sameDayDelivery: bouquet.sameDayDelivery === true,
    categoryId: bouquet.categoryId,
    colorIds: bouquet.colors?.map((color) => color.id) ?? [],
    compositions: compositionLines(bouquet),
    images: [bouquet.images?.main, ...(bouquet.images?.gallery ?? [])].filter((src): src is string => !!src),
    photoPending: false,
    createdAt: bouquet.createdAt,
    known: { category: bouquet.category, colors: bouquet.colors },
  };
}

export const compositionLines = (bouquet: Bouquet): PreviewSource["compositions"] =>
  bouquet.compositions.map((line) => ({
    id: line.id,
    quantity: line.quantity,
    name: line.product.name,
    unitPrice: line.product.price,
  }));

/** Prix saisi, sinon somme de la composition ; 0 quand il est inconnu. */
export function previewPrice(source: PreviewSource): number {
  if (source.price != null && Number.isFinite(source.price)) return source.price;
  return source.compositions.reduce((sum, line) => sum + Math.round(line.unitPrice * 100) * line.quantity, 0) / 100;
}

const hourInTunis = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hourCycle: "h23", timeZone: "Africa/Tunis" });

/** La pastille du jour : mêmes conditions que l'API. */
export function deliverableToday(source: PreviewSource, context: PreviewContext): boolean {
  return (
    source.sameDayDelivery &&
    source.status === "available" &&
    Number(hourInTunis.format(context.now)) < (context.sameDayCutoffHour ?? 0)
  );
}

export function previewData(source: PreviewSource, context: PreviewContext): PreviewData {
  const price = previewPrice(source);
  const category =
    context.categories.find((one) => one.id === source.categoryId) ??
    (source.known?.category?.id === source.categoryId ? source.known.category : undefined);
  const colors = [...context.colors, ...(source.known?.colors ?? [])];

  return {
    bouquet: {
      name: source.name,
      description: source.description,
      price,
      category: category ? { name: category.name, href: "" } : undefined,
      isFeatured: source.isFeatured,
      isNew: isNewBouquet(source.createdAt ?? context.now.toISOString(), context.newBadgeDays),
      badge: source.badge?.trim() || undefined,
      deliverableToday: deliverableToday(source, context),
      colors: source.colorIds.flatMap((id) => {
        const color = colors.find((one) => one.id === id);
        return color ? [{ id, name: color.name, hex: color.hex }] : [];
      }),
      compositions: source.compositions.map(({ id, quantity, name }) => ({ id, quantity, name })),
    },
    compareAtPrice: getCompareAtPrice({ compareAtPrice: source.compareAtPrice }, price),
    images: [...new Set(source.images)],
    status: source.status,
    phone: context.phone,
  };
}

export interface PreviewNote {
  text: string;
  warning: boolean;
}

/** Le bloc « À savoir » : ce que le client ne verra pas, et ce qui manque. */
export function previewNotes(source: PreviewSource, context: PreviewContext): PreviewNote[] {
  const notes: PreviewNote[] = [];
  const add = (text: string, warning = true) => notes.push({ text, warning });
  const label = BOUQUET_STATUS_CONFIG[source.status].label;

  if (source.status === "available") add("Visible dans le catalogue et sur sa fiche.", false);
  else if (source.status === "retired") add("Retiré : le site n’affiche ni la carte, ni la fiche.");
  else add(`« ${label} » : absent du catalogue. Sa fiche s’ouvre seulement par un lien direct.`);

  if (source.photoPending) add("Photo pas encore confirmée. Confirmez-la avant d’enregistrer.");
  else if (source.images.length === 0) add("Photo manquante : le client voit une fleur à la place.");

  const empty = [
    !source.name.trim() && "le nom",
    !source.description.trim() && "la description",
  ].filter(Boolean);
  if (empty.length) add(`À remplir : ${empty.join(", ")}.`);

  if (!source.createdAt && previewPrice(source) === 0) {
    add("Le prix peut encore se calculer à l’étape 2, avec la composition.", false);
  }
  if (deliverableToday(source, context)) {
    add("La pastille du jour disparaît après l’heure limite de commande.", false);
  }
  return notes;
}
