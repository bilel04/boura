import type { Page, Route } from "@playwright/test";
import type { CategoryListItem } from "../../src/hooks/use-categories";
import type { DeliveryZone } from "../../src/hooks/use-delivery-zones";
import {
  DeliveryType,
  OrderStatus,
  PaymentStatus,
  type Bouquet,
  type BouquetFacets,
  type CreateOrderDTO,
  type Order,
} from "../../src/lib/api/types";
import { MOCK_API_URL } from "./env";

// Served by the app itself, so next/image needs no remote host.
const IMAGE = "/web-app-manifest-512x512.png";
const DATE = "2026-01-15T10:00:00.000Z";

function bouquet(
  n: number,
  name: string,
  price: number,
  isFeatured: boolean,
  categoryId: string,
): Bouquet {
  return {
    id: `b${n}`,
    name,
    slug: name.toLowerCase().replace(/[^a-z]+/g, "-"),
    description: `Description du bouquet ${name}.`,
    images: { main: IMAGE },
    isFeatured,
    status: "available",
    isAvailable: true,
    categoryId,
    compositions: [],
    sameDayDelivery: false,
    deliverableToday: false,
    price,
    effectivePrice: price,
    createdAt: DATE,
  };
}

export const BOUQUETS: Bouquet[] = [
  bouquet(1, "Rosee du Matin", 89, true, "c1"),
  // Promotion : prix d'origine barré et étiquette libre. Pas de « Nouveau » : il
  // dépend de la date du jour et rendrait les captures instables.
  { ...bouquet(2, "Champetre", 65, true, "c1"), compareAtPrice: 85, badge: "Vase offert" },
  // Annoncé pour une livraison le jour même ; l'API en juge à chaque requête (heure limite).
  { ...bouquet(3, "Tendresse", 75, true, "c1"), deliverableToday: true },
  bouquet(4, "Eclat Royal", 120, false, "c2"),
];

// Une liste de vingt bouquets, derrière la recherche « beaucoup » : elle dépasse
// un lot sans rien changer aux autres tests.
export const MANY: Bouquet[] = Array.from({ length: 20 }, (_, i) =>
  bouquet(100 + i, `Gerbe ${String.fromCharCode(65 + i)}`, 61 + i, false, "c1"),
);

// The count and starting price come from BOUQUETS, as the backend derives them.
function category(n: number, name: string, slug: string): CategoryListItem {
  const prices = BOUQUETS.filter((b) => b.categoryId === `c${n}`).map((b) => b.effectivePrice!);
  return {
    id: `c${n}`,
    name,
    slug,
    description: `Bouquets pour ${name.toLowerCase()}.`,
    imageUrl: IMAGE,
    displayOrder: n,
    isActive: true,
    createdAt: DATE,
    updatedAt: DATE,
    bouquetCount: prices.length,
    minPrice: prices.length > 0 ? Math.min(...prices) : null,
  };
}

export const CATEGORIES: CategoryListItem[] = [
  category(1, "Mariage", "mariage"),
  category(2, "Anniversaire", "anniversaire"),
  // No available bouquet: the card shows no count line.
  category(3, "Fête des Mères", "fete-des-meres"),
];

// The bands the backend serves; the counts are derived from BOUQUETS, unfiltered.
const PRICE_BANDS = [
  { range: "0-59.99", label: "Moins de 60 DT", min: 0, max: 59.99 },
  { range: "60-99.99", label: "60 – 100 DT", min: 60, max: 99.99 },
  { range: "100-", label: "Plus de 100 DT", min: 100, max: Infinity },
];

// Colours the shop owner entered, by bouquet id (the list does not return them).
// The first bouquet carries two: it counts in both.
const COLORS = [
  { id: "k1", name: "Rose", slug: "rose", hex: "#F48FB1" },
  { id: "k2", name: "Blanc", slug: "blanc", hex: "#FFFFFF" },
];
const BOUQUET_COLORS: Record<string, string[]> = {
  [BOUQUETS[0].id]: ["rose", "blanc"],
  [BOUQUETS[2].id]: ["rose"],
};
export const hasColor = (b: Bouquet, slugs: string[]) =>
  slugs.some((slug) => BOUQUET_COLORS[b.id]?.includes(slug));

export const FACETS: BouquetFacets = {
  categories: ["c1", "c2"].map((id) => ({
    id,
    count: BOUQUETS.filter((b) => b.categoryId === id).length,
  })),
  priceRanges: PRICE_BANDS.map(({ range, label, min, max }) => ({
    range,
    label,
    count: BOUQUETS.filter((b) => b.effectivePrice! >= min && b.effectivePrice! <= max).length,
  })),
  deliverableToday: BOUQUETS.filter((b) => b.deliverableToday).length,
  colors: COLORS.map((color) => ({
    ...color,
    count: BOUQUETS.filter((b) => hasColor(b, [color.slug])).length,
  })),
  // Too few orders to rank on: the page keeps "Plus récents" first.
  popularEnabled: false,
};

export const ZONES: DeliveryZone[] = [
  { id: "z1", name: "Houmt Souk", price: 7, description: "Centre", shop: "MIDOUN", isActive: true, createdAt: DATE },
  { id: "z2", name: "Midoun", price: 10, description: "Est de l'île", shop: "MIDOUN", isActive: true, createdAt: DATE },
];

export const SLOT_ID = "5e3f6c1a-0000-4000-8000-000000000001";
const SLOT = { startTime: "09:00", endTime: "12:00", allowsDelivery: true, allowsPickup: true };

export const ORDER_NUMBER = "BOU-20260115-001";
export const ORDER_TOKEN = "e2e-token";

function order(dto: CreateOrderDTO): Order {
  const deliveryPrice = ZONES.find((z) => z.name === dto.deliveryZone)?.price ?? 0;
  const totalAmount = dto.items.reduce((sum, i) => sum + i.quantity * i.unitPrice, deliveryPrice);
  return {
    ...dto,
    isGift: dto.isGift ?? false,
    cardAnonymous: dto.cardAnonymous ?? false,
    items: dto.items.map((item, index) => ({
      ...item,
      id: `i${index + 1}`,
      orderId: "o1",
      subtotal: item.quantity * item.unitPrice,
      createdAt: DATE,
    })),
    orderSource: "APP",
    slotStart: SLOT.startTime,
    slotEnd: SLOT.endTime,
    discountAmount: 0,
    paidAmount: 0,
    depositAmount: 0,
    id: "o1",
    orderNumber: ORDER_NUMBER,
    verificationToken: ORDER_TOKEN,
    shop: dto.shop ?? "MIDOUN",
    status: dto.paymentChoice && dto.paymentChoice !== "CASH" ? OrderStatus.AWAITING_PAYMENT : OrderStatus.PENDING,
    paymentStatus: PaymentStatus.PENDING,
    totalAmount,
    deliveryPrice,
    finalAmount: totalAmount,
    createdAt: DATE,
    updatedAt: DATE,
  };
}

export const SAMPLE_ORDER = order({
  customerName: "Mohamed Ben Ahmed",
  customerEmail: "client@example.com",
  customerPhone: "23 345 678",
  deliveryType: DeliveryType.LIVRAISON,
  deliveryAddress: "12 rue des Jasmins",
  deliveryZone: "Houmt Souk",
  deliveryDate: "2026-02-14",
  slotId: SLOT_ID,
  clientRequestId: "5e3f6c1a-0000-4000-8000-000000000002",
  items: [
    {
      productType: "BOUQUET",
      bouquetId: "b1",
      bouquetName: BOUQUETS[0].name,
      bouquetImage: IMAGE,
      quantity: 2,
      unitPrice: 89,
    },
  ],
});

export interface MockApi {
  /** Bodies of the orders the page submitted. */
  createdOrders: CreateOrderDTO[];
  /** Money transfers the page declared. */
  transfers: unknown[];
  /** Calls the mock had no answer for; a test should end with none. */
  unhandled: string[];
  /** What GET /shop-info answers; a test may change it before loading a page. */
  shopInfo: Record<string, string>;
  /** A test sets it to refuse the next order with a 409 carrying this code. */
  refuseNextOrder?: string;
  /** What POST /orders/lookup answers; no order by default. */
  lookup?: Order;
}

export const SHOP_INFO: Record<string, string> = {
  phone: "+216 27 273 760",
  email: "contact@boura.tn",
  address: "Midoun Center, Midoun\nDjerba, Tunisie",
  hours: "Lundi - Samedi : 9h - 18h\nDimanche : 10h - 18h",
  instagram: "https://www.instagram.com/boura_by_cha",
  facebook: "https://www.facebook.com/EntretienJardinVentePlanteDecor",
};

// La fiche « panne-passagere » échoue à la première lecture, puis répond
let briefOutages = 0;

/**
 * Ce que l'API répond aux lectures. `undefined` : la simulation ne connaît pas
 * cet appel. Sert au navigateur (interception) et au serveur Next.js (server.ts).
 */
export function readApi(url: URL, shopInfo = SHOP_INFO): { status: number; body: unknown } | undefined {
  const path = url.pathname.replace(/^\/api/, "");
  const ok = (body: unknown) => ({ status: 200, body });
  const notFound = { status: 404, body: { statusCode: 404, message: "Bouquet introuvable", error: "Not Found" } };

  if (path === "/bouquets/featured") return ok(BOUQUETS.filter((b) => b.isFeatured));
  if (path === "/bouquets/facets") return ok(FACETS);
  if (path === "/bouquets") {
    const query = url.searchParams;
    const deliverableOnly = query.get("deliverableToday") === "true";
    const colors = query.getAll("colors[]");
    const categories = query.getAll("categories[]");
    // `?page=2` sans aucun filtre n'existe qu'au-delà d'un lot
    const beyond = Number(query.get("page")) > 1 && !deliverableOnly && !query.get("search") && !colors.length && !categories.length;
    const source = query.get("search") === "beaucoup" ? MANY : beyond ? [...BOUQUETS, ...MANY] : BOUQUETS;
    const data = source.filter(
      (b) =>
        (!deliverableOnly || b.deliverableToday) &&
        (colors.length === 0 || MANY.includes(b) || hasColor(b, colors)) &&
        (categories.length === 0 || categories.includes(b.categoryId)),
    );
    const page = Number(query.get("page") ?? 1);
    const limit = Number(query.get("limit") ?? 10);
    const totalPages = Math.ceil(data.length / limit);
    return ok({
      data: data.slice((page - 1) * limit, page * limit),
      pagination: { page, limit, total: data.length, totalPages, hasMore: page < totalPages },
    });
  }
  if (path.startsWith("/bouquets/slug/")) {
    const slug = path.split("/").pop();
    // Une panne de l'API, à distinguer d'un bouquet inconnu
    if (slug === "panne") return { status: 500, body: {} };
    if (slug === "panne-passagere") {
      return briefOutages++ === 0 ? { status: 500, body: {} } : ok({ ...BOUQUETS[0], slug });
    }
    const found = [...BOUQUETS, ...MANY].find((b) => b.slug === slug);
    if (!found) return notFound;
    // The page of one bouquet also carries its category and colours; the list does not
    return ok({
      ...found,
      category: CATEGORIES.find((c) => c.id === found.categoryId),
      colors: COLORS.filter((color) => hasColor(found, [color.slug])),
    });
  }
  if (path === "/categories") return ok(CATEGORIES);
  if (path === "/delivery-zones") return ok(ZONES);
  if (path === "/slots/week") return ok([1, 2, 3, 4, 5, 6, 0].map((weekday) => ({ weekday, ...SLOT })));
  if (path === "/slots") {
    const from = url.searchParams.get("from")!;
    const to = url.searchParams.get("to")!;
    const days = [];
    for (let day = new Date(`${from}T12:00:00Z`); day.toISOString().slice(0, 10) <= to; day.setUTCDate(day.getUTCDate() + 1)) {
      days.push({ date: day.toISOString().slice(0, 10), slotId: SLOT_ID, startTime: SLOT.startTime, endTime: SLOT.endTime, available: true });
    }
    return ok(days);
  }
  if (path === "/payment-options") {
    const due = url.searchParams.get("slotId") ? { dueAt: new Date(Date.now() + 36 * 3_600_000).toISOString() } : {};
    return ok({ bankTransfer: true, moneyTransfer: true, paymentHours: 36, ...due });
  }
  if (path === "/shop-info") return ok(shopInfo);
  if (path === "/settings") return ok({ newBadgeDays: 30 });
  return undefined;
}

export async function mockApi(page: Page): Promise<MockApi> {
  const api: MockApi = {
    createdOrders: [],
    transfers: [],
    unhandled: [],
    shopInfo: { ...SHOP_INFO },
  };
  let lastOrder = SAMPLE_ORDER;

  await page.route(`${MOCK_API_URL}/**`, async (route: Route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname.replace(/^\/api/, "");
    const key = `${request.method()} ${path}`;
    const json = (body: unknown, status = 200) => route.fulfill({ status, json: body });

    const read = request.method() === "GET" ? readApi(url, api.shopInfo) : undefined;
    if (read) return json(read.body, read.status);
    if (key === "POST /orders") {
      const dto = request.postDataJSON() as CreateOrderDTO;
      api.createdOrders.push(dto);
      const code = api.refuseNextOrder;
      if (code) {
        api.refuseNextOrder = undefined;
        return json({ statusCode: 409, message: ["Refus"], error: "Conflict", code }, 409);
      }
      lastOrder = order(dto);
      return json(lastOrder, 201);
    }
    if (key === "POST /orders/lookup") return json({ order: api.lookup ?? null });
    if (key === `GET /orders/number/${ORDER_NUMBER}`) return json(api.lookup ?? lastOrder);
    if (key === "POST /orders/verify") {
      const { orderNumber, status, deliveryDate } = lastOrder;
      return json({ orderNumber, status, deliveryDate });
    }
    if (key === `GET /orders/number/${ORDER_NUMBER}/payment`) {
      const transfer = api.transfers.length > 0;
      return json({
        choice: lastOrder.paymentChoice, awaiting: true, dueAt: new Date(Date.now() + 36 * 3_600_000).toISOString(),
        amountDue: lastOrder.finalAmount, beneficiary: "Boura Test", ...(transfer && { transferStatus: "DECLARED" }),
      });
    }
    if (key === `POST /orders/number/${ORDER_NUMBER}/transfer`) {
      api.transfers.push(request.postDataJSON());
      return route.fulfill({ status: 204 });
    }
    if (key === "POST /email") return json({ success: true, message: "Message reçu" });

    api.unhandled.push(key);
    return json({ statusCode: 404, message: `Mock API: ${key}`, error: "Not Found" }, 404);
  });

  // The home hero is hot-linked from Unsplash, and the image optimizer stalls
  // some first requests on a cold server: answer both with a local file.
  for (const pattern of ["https://images.unsplash.com/**", "**/_next/image?**"]) {
    await page.route(pattern, (route) => route.fulfill({ path: "public/web-app-manifest-512x512.png" }));
  }

  // Aucune mesure d’audience ne part des tests
  await page.route(/googletagmanager\.com|google-analytics\.com/, (route) =>
    route.fulfill({ contentType: "text/javascript", body: "" }),
  );

  return api;
}

/** Marks cookie consent as already given, so the banner stays out of the way. */
export async function dismissCookieBanner(page: Page) {
  await page.addInitScript(() => {
    localStorage.setItem(
      "cookie-consent",
      JSON.stringify({
        state: { hasConsented: true, preferences: { necessary: true, analytics: false, marketing: false } },
        version: 0,
      }),
    );
  });
}
