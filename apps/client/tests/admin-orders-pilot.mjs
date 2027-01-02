// Browser acceptance of the admin pilot, using the workspace's existing Playwright installation.
import { chromium, expect } from "@playwright/test";
import { mkdir } from "node:fs/promises";

const origin = "http://localhost:3002";

function capture(page, name, fullPage = false) {
  return page.screenshot({
    path: "pilot-captures/" + name,
    fullPage,
    animations: "disabled",
    style: "nextjs-portal { display: none !important; }",
  });
}

async function expectWithinViewport(locator) {
  await expect.poll(async () => locator.evaluate(element => {
    const rect = element.getBoundingClientRect();
    return rect.left >= 0 && rect.right <= window.innerWidth;
  })).toBe(true);
}

async function checkDialogKeyboard(page, opener, name) {
  await opener.focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog", { name });
  await expect(dialog).toBeVisible();
  await expect(dialog.locator(":focus")).toHaveCount(1);
  for (const key of ["Shift+Tab", "Tab"]) {
    await page.keyboard.press(key);
    await expect(dialog.locator(":focus")).toHaveCount(1);
  }
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(opener).toBeFocused();
}
const order = {
  shop: "MIDOUN", id: "pilot", orderNumber: "BR-TEST-1284", customerName: "Cliente Démo", customerPhone: "20000000",
  customerEmail: "client@example.test", orderSource: "PHONE", deliveryType: "MAGASIN",
  deliveryDate: "2026-12-12", createdAt: "2026-12-09T10:00:00Z", status: "CONFIRMED",
  paymentStatus: "PARTIAL", finalAmount: 185, totalAmount: 185, paidAmount: 80,
  depositAmount: 80, discountAmount: 0, deliveryPrice: 0, items: [],
};
const listOrders = [
  order,
  ...[
    ["Amel Démo", "READY", "PAID", 95],
    ["Sonia Démo", "PREPARING", "PAID", 240],
    ["Salma Démo", "DRAFT", "PENDING", 320],
    ["Karim Démo", "PENDING", "PENDING", 100],
    ["Nour Démo", "DELIVERED", "PAID", 150],
    ["Hedi Démo", "CANCELLED", "REFUNDED", 110],
    ["Inès Démo", "CONFIRMED", "FAILED", 75],
  ].map(([customerName, status, paymentStatus, finalAmount], index) => ({
    ...order,
    id: `visual-${index + 1}`,
    orderNumber: `BR-TEST-${1283 - index}`,
    customerName,
    status,
    paymentStatus,
    finalAmount,
  })),
];
let firstPasswordChanged = false;
let passwordWrites = 0;
const firstEmail = "premiere@example.test";
const floristEmail = "fleuriste@example.test";
const courierEmail = "livreur@example.test";
// Fausse connexion : chaque page garde son compte. Le vrai cookie, son origine et sa
// révocation sont vérifiés par les tests de l'API.
function fakeAuth() {
  let user = null;
  const handle = async route => {
    const { pathname } = new URL(route.request().url());
    if (pathname.endsWith("/auth/me")) {
      if (!user) return route.fulfill({ status: 401, json: { message: "Session expirée" } });
      return route.fulfill({ json: { ...user, mustChangePassword: user.id === "first" && !firstPasswordChanged } });
    }
    if (pathname.endsWith("/auth/logout")) {
      if (handle.unavailable) return route.fulfill({ status: 503, json: { message: "Service indisponible" } });
      user = null;
      return route.fulfill({ json: { message: "Déconnecté" } });
    }
    if (!pathname.endsWith("/auth/login")) return route.fallback();
    const { email, password } = route.request().postDataJSON();
    if (password === "rate-limited") return route.fulfill({ status: 429, json: { message: "Trop de requêtes" } });
    if (password === "wrong-password") return route.fulfill({ status: 401, json: { message: "Identifiants invalides" } });
    const first = email === firstEmail;
    user = { id: first ? "first" : "test", email, name: "Équipe démo", role: { [floristEmail]: "FLEURISTE", [courierEmail]: "COURIER" }[email] ?? "ADMIN" };
    return route.fulfill({ json: { user: { ...user, mustChangePassword: first && !firstPasswordChanged } } });
  };
  handle.expire = () => { user = null; };
  return handle;
}
const browser = await chromium.launch();
// Tout blocage par la politique de sécurité du contenu fait échouer le parcours
const cspViolations = [];
async function openPage(options, violations = cspViolations) {
  const page = await browser.newPage(options);
  await page.exposeFunction("reportCspViolation", violation => violations.push(violation));
  await page.addInitScript(() => document.addEventListener("securitypolicyviolation", event =>
    window.reportCspViolation(`${event.effectiveDirective} ${event.blockedURI || "inline"} sur ${location.pathname}`)));
  return page;
}
try {
  const page = await openPage({ viewport: { width: 1440, height: 1000 }, hasTouch: true });
  const drafts = [];
  const orderFilterRequests = [];
  let inboxLoads = 0;
  let inboxUnavailable = true;
  let rejectMark = true;
  const createdAt = "2026-12-10T09:30:00Z";
  let notifications = [
    { id: "stock-notice", type: "LOW_STOCK", payload: { productId: "rose", productName: "Rose rouge", currentStock: 18, threshold: 30 }, isRead: false, createdAt, expiresAt: null },
    { id: "order-notice", type: "NEW_ORDER", payload: { orderId: order.id, orderNumber: order.orderNumber, customerName: order.customerName, totalAmount: 185, itemCount: 1, deliveryZone: null }, isRead: false, createdAt, expiresAt: null },
    { id: "read-notice", type: "ORDER_CANCELLED", payload: { orderId: order.id, orderNumber: order.orderNumber, customerName: order.customerName, totalAmount: 185 }, isRead: true, createdAt, expiresAt: null },
  ];
  let failShopLoad = true;
  let failShopSave = true;
  const settingsWrites = [];
  const shopWrites = [];
  const adminSettings = {
    settings: [
      { key: "newBadgeDays", group: "catalogue", value: 30, source: "default", fallbackValue: 30, min: 0, max: 365 },
      { key: "popularityMinOrders", group: "catalogue", value: 5, source: "default", fallbackValue: 5, min: 0, max: 10000 },
      { key: "popularityWindowDays", group: "catalogue", value: 90, source: "default", fallbackValue: 90, min: 1, max: 365 },
      { key: "sameDayCutoffHour", group: "livraison", value: 14, source: "database", fallbackValue: 12, min: 0, max: 23 },
      { key: "prepHours", group: "livraison", value: 3, source: "default", fallbackValue: 3, min: 0, max: 72 },
      { key: "bookingHorizonDays", group: "livraison", value: 60, source: "default", fallbackValue: 60, min: 1, max: 365 },
      { key: "paymentHours", group: "livraison", value: 48, source: "default", fallbackValue: 48, min: 1, max: 365 },
    ],
    popularity: { countedOrders: 10, windowDays: 90, minOrders: 5 },
  };
  let shopInfo = {
    phone: "+216 20 000 000",
    email: "contact@example.test",
    address: "Midoun",
    hours: "9h - 18h",
    facebook: "https://facebook.com/demo",
    instagram: "https://instagram.com/demo",
    houmtSoukOpeningDate: "2027-01-10",
    houmtSoukOpeningStart: "11:00",
    houmtSoukOpeningEnd: "17:00",
  };
  let paymentJournalLoads = 0;
  const stats = {
    today: { date: "2026-12-09", count: 14, orderDelta: 3, revenue: 125.5, delta: 20 },
    pending: 5, toDeliverToday: 8, lowStockCount: 1, preparing: 2, ready: 1,
    recentOrders: listOrders.slice(0, 5),
    weeklySales: Array.from({ length: 7 }, (_, index) => ({
      date: "2026-12-0" + (index + 3), day: ["jeu.", "ven.", "sam.", "dim.", "lun.", "mar.", "mer."][index],
      orders: index === 6 ? 2 : 0, revenue: [80.001, 120, 0, 63.25, 90.5, 150, 125.5][index],
    })),
  };
  const journal = {
    date: "2026-12-09", totalCollected: 125.5, fullyPaid: 0, partiallyPaid: 125.5, totalOrders: 1,
    totalRefunded: 10, netCollected: 115.5, netCash: 70, withCouriers: 0, handovers: [],
    cashBoxes: [{ shop: "MIDOUN", cashIn: 80, refunded: 10, netCash: 70 }, { shop: "HOUMT_SOUK", cashIn: 0, refunded: 0, netCash: 0 }],
    refunds: [{ id: "refund", orderId: "pilot", orderNumber: order.orderNumber, customerName: order.customerName,
      amount: 10, reason: "Geste commercial", refundedAt: "2026-12-09T11:00:00Z", voidedAt: null }],
    orders: [{ ...order, paymentLabel: "Partiellement payé", paymentHistory: [
      { id: "deposit", amount: 80, paidAt: "2026-12-09T09:00:00Z", paymentType: "DEPOSIT", paymentMethod: "CASH", shop: "MIDOUN" },
      { id: "card", amount: 45.5, paidAt: "2026-12-09T10:00:00Z", paymentType: "PAYMENT", paymentMethod: "CARD", shop: "MIDOUN" },
    ] }],
  };
  const category = { id: "2c09c5b1-e244-4aa5-a284-73e048666f13", name: "Anniversaire", slug: "anniversaire", isActive: true, bouquetCount: 2 };
  const categorySamples = [
    ["amour", "Amour", 11], ["mariage", "Mariage", 9], ["naissance", "Naissance", 6],
    ["felicitations", "Félicitations", 5], ["deuil", "Deuil", 0],
  ].map(([slug, name, bouquetCount]) => ({ id: slug, slug, name, bouquetCount, isActive: bouquetCount > 0 }));
  const colors = [
    ["rouge", "Rouge", "#B3243B", 18],
    ["blanc", "Blanc", "#F7F5F0", 15],
    ["rose", "Rose", "#E9A9B8", 2],
    ["jaune", "Jaune", "#E8B92F", 7],
    ["prune", "Prune", "#785774", 4],
    ["orange", "Orange", "#D9742B", 0],
  ].map(([slug, name, hex, bouquetCount], index) => ({
    id: `b92001b2-89b6-4126-b61b-${String(index + 1).padStart(12, "0")}`,
    name, slug, hex, displayOrder: index + 1, bouquetCount, isActive: bouquetCount > 0,
  }));
  const roseColor = colors.find(color => color.slug === "rose");
  let categoryDeletes = 0;
  let colorDeletes = 0;
  const colorWrites = [];
  const componentId = "091d26d7-e7b9-4690-a3a1-8415c4af9c78";
  let catalog = [{
    id: "winter", name: "Jasmin d’hiver", description: "Bouquet de fleurs de saison", effectivePrice: 75, compareAtPrice: 95,
    category, categoryId: category.id, sameDayDelivery: true, status: "available", compositions: [],
  }];
  catalog.push(...[
    ["Rose éternelle", 120, "out_of_stock", "Rose rouge"],
    ["Soleil de Djerba", 65, "available", "Gerbera"],
    ["Lys royal", 150, "on_order", "Lys oriental"],
    ["Douceur rose", 75, "available", "Rose blanche"],
    ["Brise marine", 85, "available", "Gypsophile"],
    ["Matin clair", 40, "available", "Gerbera"],
    ["Rose des sables", 78, "out_of_stock", "Rose rouge"],
    ["Floraison", 89, "available", "Lys oriental"],
    ["Fleur de sel", 80, "available", "Rose blanche"],
    ["Matin de jasmin", 95, "available", "Gypsophile"],
    ["Jardin d’hiver", 60, "on_order", "Rose rouge"],
  ].map(([name, effectivePrice, status, productName], index) => ({
    id: `bouquet-fixture-${index}`, name, effectivePrice, status,
    description: `Bouquet de ${productName.toLowerCase()}`, category,
    sameDayDelivery: status === "available",
    compositions: [{ quantity: 7, product: { name: productName, price: 2.5 } }],
  })));
  const bouquetWrites = [];
  const bouquetEdits = [];
  let product = { id: "rose", name: "Rose rouge", description: "Tige 50 cm", unit: "TIGE", stockQuantity: 18, maxStock: 200, stockAlertThreshold: 30, price: 2.5, isAvailable: true };
  const uncappedProduct = { ...product, id: "eucalyptus", name: "Eucalyptus", stockQuantity: 40, maxStock: null };
  const stockSamples = [
    ["kraft", "Papier kraft", "Emballage", 6, 150, 0.8],
    ["rose-blanche", "Rose blanche", "Tige 50 cm", 140, 200, 2.5],
    ["lys", "Lys oriental", "Tige fleurie", 45, 80, 5.5],
    ["gerbera", "Gerbera", "Couleurs variées", 90, 150, 1.8],
    ["vase", "Vase en verre", "Hauteur 25 cm", 22, 40, 12],
    ["gypsophile", "Gypsophile", "Petites fleurs blanches", 30, 60, 4],
  ].map(([id, name, description, stockQuantity, maxStock, price]) => ({
    ...product, id, name, description, stockQuantity, maxStock, price,
    stockAlertThreshold: id === "vase" ? 10 : product.stockAlertThreshold,
  }));
  const movements = [];
  const restocks = [];
  let currentOrder = {
    ...order, deliveryPrice: 10,
    statusHistory: [
      { status: "PENDING", changedAt: "2026-12-09T10:00:00Z" },
      { status: "CONFIRMED", changedAt: "2026-12-09T10:08:00Z" },
    ],
    items: [
      { id: "winter-line", bouquetName: "Jasmin d’hiver", quantity: 1, unitPrice: 95, subtotal: 95 },
      { id: "custom-line", bouquetName: "Composition personnalisée", quantity: 1, unitPrice: 80, subtotal: 80 },
    ],
  };
  const orderPayments = [{
    id: "existing-deposit", amount: 80, discountAmount: 0, paymentMethod: "CASH",
    paymentType: "DEPOSIT", paymentStatus: "PARTIAL", paidAt: "2026-12-09T10:00:00Z",
  }];
  const paymentRequests = [];
  const statusRequests = [];
  const deposits = [];
  let rejectDeposit = false;
  const draftFailures = [];
  let recoveredReservation = null;
  let preorder = {
    ...order, id: "preorder", status: "DRAFT", deliveryPrice: 10, depositAmount: 20, paidAmount: 20,
    statusHistory: [{ status: "DRAFT", changedAt: "2026-12-09T10:00:00Z" }],
  };
  const confirmations = [];
  const walkInRequests = [];
  const bouquet = { id: "55cbf609-23f7-47b7-87a5-f4dbb953cc70", name: "Lys royal", calculatedPrice: 75, thumbnail: null };
  await page.route("**/fixture-api/**", route => {
    const url = new URL(route.request().url());
    let data = [];
    if (url.pathname.endsWith("/admin/settings")) {
      if (route.request().method() === "PATCH") {
        const dto = route.request().postDataJSON();
        settingsWrites.push(dto);
        for (const setting of adminSettings.settings) {
          if (!(setting.key in dto)) continue;
          setting.value = dto[setting.key] ?? setting.fallbackValue;
          setting.source = dto[setting.key] === null ? "default" : "database";
        }
      }
      return route.fulfill({ json: adminSettings });
    }
    if (url.pathname.endsWith("/admin/shop-info")) {
      if (route.request().method() === "PATCH") {
        const dto = route.request().postDataJSON();
        shopWrites.push(dto);
        if (failShopSave) return route.fulfill({ status: 503, json: { message: "Service indisponible" } });
        shopInfo = { ...shopInfo, ...dto };
      } else if (failShopLoad) {
        return route.fulfill({ status: 503, json: { message: "Service indisponible" } });
      }
      return route.fulfill({ json: shopInfo });
    }
    if (url.pathname.endsWith("/admin/notifications/count")) {
      return route.fulfill({ json: notifications.filter(item => !item.isRead).length });
    }
    if (url.pathname.endsWith("/admin/notifications/inbox")) {
      inboxLoads++;
      if (inboxUnavailable) return route.fulfill({ status: 503, json: { message: "Service indisponible" } });
      return route.fulfill({ json: notifications });
    }
    if (url.pathname.endsWith("/admin/notifications/stock-notice/read")) {
      if (rejectMark) return route.fulfill({ status: 503, json: { message: "Service indisponible" } });
      notifications = notifications.map(item => item.id === "stock-notice" ? { ...item, isRead: true } : item);
      return route.fulfill({ json: {} });
    }
    if (url.pathname.endsWith("/admin/notifications/read-all")) {
      notifications = notifications.map(item => ({ ...item, isRead: true }));
      return route.fulfill({ json: {} });
    }
    if (url.pathname.endsWith("/admin/dashboard/stats")) return route.fulfill({ json: stats });
    if (url.pathname.endsWith("/refunds")) return route.fulfill({ json: [] });
    if (url.pathname.endsWith("/admin/orders/daily-payments")) {
      paymentJournalLoads++;
      if (url.searchParams.get("date") !== journal.date) return route.fulfill({ status: 400, json: { message: "Date incorrecte" } });
      return route.fulfill({ json: journal });
    }
    if (url.pathname.endsWith("/admin/categories")) return route.fulfill({ json: [category, ...categorySamples] });
    if (url.pathname.endsWith("/admin/categories/" + category.id + "/deactivate-check")) return route.fulfill({
      json: { canDeactivate: false, bouquetCount: 2, message: "Impossible de désactiver cette catégorie : 2 bouquets sont liés à cette catégorie." },
    });
    if (url.pathname.endsWith("/admin/categories/" + category.id + "/bouquets")) return route.fulfill({
      json: [{ id: "winter", name: "Jasmin d’hiver", status: "out_of_stock", price: 75 }],
    });
    if (url.pathname.endsWith("/admin/categories/" + category.id) && route.request().method() === "DELETE") {
      categoryDeletes++;
      return route.fulfill({ status: 409, json: { message: "Catégorie utilisée" } });
    }
    if (url.pathname.endsWith(`/admin/colors/${roseColor.id}`) && route.request().method() === "DELETE") {
      colorDeletes++;
      return route.fulfill({ status: 409, json: { message: "Impossible de désactiver Rose : 2 bouquets la portent." } });
    }
    if (url.pathname.endsWith("/admin/colors")) {
      if (route.request().method() === "POST") {
        const body = route.request().postDataJSON();
        colorWrites.push(body);
        const saved = { ...body, id: "mauve", slug: "mauve", displayOrder: 4, bouquetCount: 0 };
        colors.push(saved);
        return route.fulfill({ json: saved });
      }
      return route.fulfill({ json: colors });
    }
    if (url.pathname === "/fixture-api/colors") {
      return route.fulfill({ json: colors.filter(color => color.isActive) });
    }
    if (url.pathname.endsWith("/admin/bouquets/created") && route.request().method() === "PATCH") {
      const fields = route.request().postDataJSON();
      bouquetEdits.push(fields);
      const existing = catalog.find(item => item.id === "created");
      const updated = {
        ...existing, ...fields, effectivePrice: fields.price ?? existing.effectivePrice,
        colors: colors.filter(color => fields.colorIds.includes(color.id)),
      };
      catalog = catalog.map(item => item.id === updated.id ? updated : item);
      return new Promise(resolve => setTimeout(resolve, 200)).then(() => route.fulfill({ json: updated }));
    }
    if (url.pathname.endsWith("/admin/bouquets/winter") && route.request().method() === "DELETE") {
      catalog = catalog.map(item => item.id === "winter" ? { ...item, status: "retired" } : item);
      return route.fulfill({ json: { message: "Bouquet retiré de la vente" } });
    }
    if (url.pathname.endsWith("/admin/bouquets")) {
      if (route.request().method() === "POST") {
        const body = route.request().postDataJSON();
        bouquetWrites.push(body);
        const created = { ...body, id: "created", category, effectivePrice: body.price,
          compositions: body.compositions.map((line, index) => ({ ...line, id: String(index), product: { name: "Rose rouge", price: 2.5 } })) };
        catalog.unshift(created);
        return new Promise(resolve => setTimeout(resolve, 220)).then(() => route.fulfill({ json: created }));
      }
      const search = url.searchParams.get("search")?.toLowerCase();
      const status = url.searchParams.get("status");
      const page = Number(url.searchParams.get("page") ?? 1);
      const limit = Number(url.searchParams.get("limit") ?? 10);
      // Les deux bouquets qui portent le rose, pour la fenêtre de désactivation
      const linked = url.searchParams.get("colorId") === roseColor.id;
      const items = (linked ? catalog.slice(0, 2) : catalog).filter(item =>
        (!search || item.name.toLowerCase().includes(search)) && (!status || item.status === status));
      const start = (page - 1) * limit;
      return route.fulfill({ json: {
        data: items.slice(start, start + limit), total: items.length,
        totalPages: Math.ceil(items.length / limit), page, limit,
      } });
    }
    if (url.pathname.endsWith("/admin/products/units")) return route.fulfill({ json: ["TIGE", "BOUQUET", "PIECE", "PAPIER"] });
    if (url.pathname.endsWith("/admin/products/stats")) {
      const items = [product, uncappedProduct, ...stockSamples];
      return route.fulfill({ json: {
        totalItems: items.length,
        totalValue: items.reduce((value, item) => value + item.stockQuantity * item.price, 0),
        lowStockCount: items.filter(item => item.stockQuantity <= item.stockAlertThreshold).length,
      } });
    }
    if (url.pathname.endsWith("/admin/products")) {
      const search = url.searchParams.get("search");
      const items = search
        ? [{ ...product, id: componentId }, uncappedProduct, ...stockSamples].filter(candidate => candidate.name.toLowerCase().includes(search.toLowerCase()))
        : [product, uncappedProduct, ...stockSamples];
      if (url.searchParams.get("lowStock") === "true") {
        expect(url.searchParams.get("available")).toBe("true");
        const alerts = items.filter(candidate => candidate.isAvailable && candidate.stockQuantity <= candidate.stockAlertThreshold);
        return route.fulfill({ json: { data: alerts, total: alerts.length, totalPages: 1, page: 1, limit: 5 } });
      }
      const data = url.searchParams.get("stockStatus") === "out_of_stock" ? [] : items;
      return route.fulfill({ json: { data, total: data.length, totalPages: 1, page: 1, limit: 10 } });
    }
    if (url.pathname.endsWith("/admin/products/rose/stock")) {
      const payload = route.request().postDataJSON();
      restocks.push(payload);
      const previousQuantity = product.stockQuantity;
      product = { ...product, stockQuantity: previousQuantity + payload.quantity };
      movements.push({ id: "movement", movementType: "IN", previousQuantity, newQuantity: product.stockQuantity, createdAt: "2026-12-09T12:00:00Z" });
      return new Promise(resolve => setTimeout(resolve, 200)).then(() => route.fulfill({ json: product }));
    }
    if (url.pathname.endsWith("/admin/products/rose/movements")) return route.fulfill({ json: movements });
    if (url.pathname.endsWith("/admin/orders/pilot/status") && route.request().method() === "PATCH") {
      const request = route.request().postDataJSON();
      statusRequests.push(request);
      currentOrder = {
        ...currentOrder,
        status: request.status,
        statusHistory: [...currentOrder.statusHistory, {
          status: request.status, changedAt: "2026-12-09T12:30:00Z",
          // Comme l'API : le motif de l'argent rejoint les notes
          note: [request.notes, request.refundReason && `À rembourser : ${request.refundReason}`].filter(Boolean).join(" — ") || undefined,
        }],
      };
      return new Promise(resolve => setTimeout(resolve, 200)).then(() => route.fulfill({ json: currentOrder }));
    }
    if (url.pathname.endsWith("/admin/orders/pilot/discount")) {
      const discount = route.request().postDataJSON();
      currentOrder = { ...currentOrder, ...discount, finalAmount: 185 - discount.discountAmount };
      data = currentOrder;
    } else if (url.pathname.endsWith("/admin/orders/pilot/payments")) {
      if (route.request().method() === "POST") {
        const payment = route.request().postDataJSON();
        paymentRequests.push(payment);
        currentOrder = { ...currentOrder, paidAmount: currentOrder.paidAmount + payment.amount - payment.discountAmount };
        const entry = { ...payment, id: "card-payment", paidAt: "2026-12-09T12:00:00Z", paymentType: "PAYMENT" };
        orderPayments.push(entry);
        return new Promise(resolve => setTimeout(resolve, 250)).then(() => route.fulfill({ json: entry }));
      }
      data = orderPayments;
    } else if (url.pathname.endsWith("/admin/orders/walk-in") && route.request().method() === "POST") {
      walkInRequests.push(route.request().postDataJSON());
      return new Promise(resolve => setTimeout(resolve, 250)).then(() => route.fulfill({
        json: { ...order, id: "walk-in", orderSource: "MAGASIN", paymentStatus: "PARTIAL" },
      }));
    } else if (url.pathname.endsWith("/admin/orders/walk-in")) {
      data = order;
    } else if (url.pathname.endsWith("/admin/bouquets/search")) {
      data = { data: [bouquet], pagination: { page: 1, hasMore: false } };
    } else if (url.pathname.endsWith("/admin/orders/preorder/confirm-with-items")) {
      const confirmation = route.request().postDataJSON();
      confirmations.push(confirmation);
      if (confirmations.length === 1) {
        return route.fulfill({ status: 409, json: { message: "Stock insuffisant" } });
      }
      preorder = {
        ...preorder, status: "CONFIRMED", paidAmount: 50, finalAmount: 144, items: confirmation.items,
        statusHistory: [...preorder.statusHistory, { status: "CONFIRMED", changedAt: "2026-12-09T12:30:00Z" }],
      };
      return new Promise(resolve => setTimeout(resolve, 250)).then(() => route.fulfill({ json: preorder }));
    } else if (url.pathname.endsWith("/admin/orders/preorder")) {
      data = preorder;
    } else if (url.pathname.endsWith("/admin/orders/draft")) {
      const draftRequest = route.request().postDataJSON();
      drafts.push(draftRequest);
      const failure = draftFailures.shift();
      if (failure === "rejected") {
        return route.fulfill({ status: 400, json: { message: "Date de livraison indisponible" } });
      }
      if (failure === "network") {
        recoveredReservation = {
          ...order, ...draftRequest, id: "recovered", orderNumber: "BR-RECUP-0001", status: "DRAFT",
        };
        return route.abort("connectionreset");
      }
      data = order;
    } else if (url.pathname.endsWith("/payments/deposit")) {
      deposits.push(route.request().postDataJSON());
      if (rejectDeposit) return route.fulfill({ status: 409, json: { message: "Encaissement à vérifier" } });
      data = { id: "payment" };
    } else if (url.pathname.endsWith("/delivery-zones")) {
      data = [{ id: "zone", name: "Houmt Souk", price: 5, shop: "HOUMT_SOUK", isActive: true }];
    } else if (url.pathname.endsWith("/admin/orders")) {
      const applied = ["status", "paymentStatus", "deliveryDateFrom", "deliveryDateTo"].some(key => url.searchParams.has(key));
      if (applied) orderFilterRequests.push(Object.fromEntries(url.searchParams));
      const orders = applied || url.searchParams.has("search")
        ? []
        : recoveredReservation ? [recoveredReservation, ...listOrders] : listOrders;
      data = { data: orders, total: orders.length, page: 1, limit: 10 };
    } else if (url.pathname.endsWith("/admin/orders/pilot")) {
      data = currentOrder;
    }
    return route.fulfill({ json: data });
  });
  const pageAuth = fakeAuth();
  await page.route("**/fixture-api/auth/**", pageAuth);
  await page.goto(origin + "/login");
  await page.locator("#email").fill("admin@example.test");
  await page.locator("#password").fill("Demo-password-123!");
  await page.locator("button[type=submit]").click();
  await page.waitForURL("**/dashboard");
  await expect(page.getByRole("heading", { name: "Tableau de bord" })).toBeVisible();
  const revenueKpi = page.locator("dl > div").filter({ hasText: "Revenus du jour" });
  await expect(revenueKpi).toHaveCSS("background-color", "rgb(247, 220, 227)");
  const pendingKpi = page.locator("dl > div").filter({ hasText: "En attente" });
  await expect(pendingKpi).toContainText("5");
  await expect(page.getByText("3 de plus qu’hier", { exact: true })).toBeVisible();
  const weeklySales = page.getByRole("region", { name: "Ventes de la semaine" });
  await expect(weeklySales).toContainText("629,251 TND");
  const chartLabel = weeklySales.getByText("80,001", { exact: true });
  await expect(chartLabel).toBeVisible();
  const days = weeklySales.getByRole("list", { name: "Encaissements sur sept jours" }).getByRole("listitem");
  await expect(days).toHaveCount(7);
  await expect(days.last()).toHaveAttribute("aria-current", "date");
  await expect(days.last()).toContainText("125,500 TND");
  const recent = page.getByRole("region", { name: "Commandes récentes" });
  await expect(recent.getByRole("table").getByRole("row")).toHaveCount(6);
  await expect(recent.getByRole("link", { name: `Ouvrir la commande ${order.orderNumber}` })).toHaveAttribute("href", `/orders/${order.id}`);
  await mkdir("pilot-captures", { recursive: true });
  await page.setViewportSize({ width: 1280, height: 1000 });
  await capture(page, "tableau-de-bord-bureau.png", true);
  expect(paymentJournalLoads).toBe(0);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(chartLabel).toBeHidden();
  const mobileRecent = page.getByRole("list", { name: "Commandes récentes sur mobile" });
  await expect(mobileRecent.getByRole("listitem")).toHaveCount(5);
  await expect(mobileRecent.getByRole("link").filter({ hasText: order.customerName })).toHaveAttribute("href", `/orders/${order.id}`);
  const revenueButton = page.getByRole("button", { name: "Voir le détail des revenus" });
  await expectWithinViewport(revenueButton);
  await capture(page, "tableau-de-bord-mobile.png", true);
  await revenueButton.focus();
  await page.keyboard.press("Enter");
  const revenue = page.getByRole("dialog", { name: "Revenus du jour" });
  await expect(revenue.getByRole("list", { name: "Encaissements du jour" }).getByRole("listitem")).toHaveCount(2);
  await expect(revenue.locator('dl[aria-label="Encaissements"]')).toContainText("125,500 TND");
  // Les caisses suivent le total, sans qu'aucun chiffre disparaisse
  await expect(revenue.locator('dl[aria-label="Totaux des caisses"]')).toContainText("Chez les livreurs");
  await expect(revenue.getByRole("button", { name: "Fermer", exact: true })).toBeVisible();
  await expect(revenue).toContainText("Paiement · Carte");
  await expect(revenue).toContainText("Acompte · Espèces");
  expect(paymentJournalLoads).toBe(1);
  await capture(page, "revenus-mobile.png");
  await page.keyboard.press("Escape");
  await expect(revenue).toBeHidden();
  await expect(revenueButton).toBeFocused();
  await page.getByRole("link", { name: "À réapprovisionner" }).tap();
  await expect(page).toHaveURL(/\/inventory\?lowStock=true$/);
  const productsAtRisk = page.getByRole("list", { name: "Produits en stock" });
  await expect(productsAtRisk).toContainText("Rose rouge");
  await expect(productsAtRisk.getByText("Eucalyptus", { exact: true })).toHaveCount(0);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(origin + "/orders");
  await expect(page.getByRole("table").getByText(order.customerName)).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Commandes");
  const navigation = page.getByRole("navigation", { name: "Navigation du backoffice" });
  await expect(navigation.getByRole("link", { name: "Commandes" })).toHaveAttribute("aria-current", "page");
  await mkdir("pilot-captures", { recursive: true });
  const createActions = page.getByRole("group", { name: "Créer une commande" });
  const reservation = createActions.getByRole("button", { name: /réservation/i });
  const walkIn = createActions.getByRole("button", { name: /sur place/i });
  await expect(page.getByRole("table").getByRole("row")).toHaveCount(listOrders.length + 1);
  await expect(reservation).toHaveAccessibleName("Nouvelle réservation");
  await expect(walkIn).toHaveAccessibleName("Commande sur place");
  await expect.poll(async () => {
    const heading = await page.getByRole("heading", { level: 1 }).boundingBox();
    const actions = await createActions.boundingBox();
    return heading && actions && actions.x > heading.x + heading.width &&
      actions.y < heading.y + heading.height && actions.y + actions.height > heading.y;
  }).toBe(true);
  await capture(page, "liste-bureau.png");
  await checkDialogKeyboard(page, reservation, "Nouvelle réservation");
  await checkDialogKeyboard(page, walkIn, "Commande sur place");
  expect(drafts).toHaveLength(0);
  expect(walkInRequests).toHaveLength(0);
  await page.setViewportSize({ width: 390, height: 844 });
  const card = page.getByRole("link").filter({ hasText: order.customerName });
  await expect(card).toContainText("185,000 TND");
  await expectWithinViewport(card);
  await expect(navigation).toBeHidden();
  const menu = page.getByRole("button", { name: "Ouvrir le menu" });
  await menu.tap();
  await expect(navigation.getByRole("link", { name: "Commandes" })).toBeVisible();
  await navigation.getByRole("link", { name: "Commandes" }).tap();
  await expect(menu).toHaveAttribute("aria-expanded", "false");
  await expect(navigation).toBeHidden();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth === window.innerWidth)).toBe(true);
  await expect(reservation).toHaveAccessibleName("Réservation");
  await expect(walkIn).toHaveAccessibleName("Sur place");
  const atViewportBottom = () => createActions.evaluate(element => {
    const bounds = element.getBoundingClientRect();
    return bounds.left === 0 && Math.abs(bounds.bottom - window.innerHeight) <= 1;
  });
  await expect.poll(atViewportBottom).toBe(true);
  await capture(page, "liste-mobile.png");
  const lastCard = page.getByRole("link").filter({ hasText: listOrders.at(-1).customerName });
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await expect.poll(atViewportBottom).toBe(true);
  await expect.poll(async () => {
    const last = await lastCard.boundingBox();
    const actions = await createActions.boundingBox();
    return last && actions && last.y > 0 && last.y + last.height < actions.y;
  }).toBe(true);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.setViewportSize({ width: 320, height: 680 });
  await expectWithinViewport(reservation);
  await expectWithinViewport(walkIn);
  await expect.poll(atViewportBottom).toBe(true);
  await page.setViewportSize({ width: 390, height: 844 });
  const findOrder = page.getByRole("textbox", { name: "Rechercher une commande" });
  await expect(findOrder).toBeVisible();
  const filtersButton = page.getByRole("button", { name: /^Filtres/ });
  await filtersButton.focus();
  await page.keyboard.press("Enter");
  const orderFilters = page.getByRole("dialog", { name: "Filtres" });
  await expect(orderFilters).toBeVisible();
  await expect.poll(() => orderFilters.evaluate(dialog =>
    Math.abs(dialog.getBoundingClientRect().bottom - window.innerHeight) <= 1
  )).toBe(true);
  await orderFilters.getByRole("button", { name: "Demain", exact: true }).tap();
  await page.keyboard.press("Escape");
  await expect(orderFilters).toBeHidden();
  await expect(filtersButton).toBeFocused();
  expect(orderFilterRequests).toHaveLength(0);

  const dateBeforeFilters = await page.evaluate(() => Date.now());
  await page.clock.setFixedTime(new Date("2026-12-12T23:30:00Z"));
  await filtersButton.tap();
  await expect(orderFilters.getByRole("button", { name: "Toutes", exact: true })).toHaveAttribute("aria-pressed", "true");
  await orderFilters.getByRole("combobox", { name: "Statut de commande" }).click();
  await page.getByRole("option", { name: "En attente", exact: true }).click();
  await orderFilters.getByRole("button", { name: "Ce week-end", exact: true }).tap();
  await expect(orderFilters.getByRole("button", { name: "Ce week-end", exact: true })).toHaveAttribute("aria-pressed", "true");
  expect(orderFilterRequests).toHaveLength(0);
  await capture(page, "filtres-commandes-mobile.png");
  await orderFilters.getByRole("button", { name: "Voir les résultats" }).tap();
  await expect(orderFilters).toBeHidden();
  await expect(filtersButton).toHaveAccessibleName("Filtres · 2 actifs");
  await expect(page.getByText("Aucun résultat", { exact: true })).toBeVisible();
  expect(orderFilterRequests.at(-1)).toMatchObject({
    status: "PENDING",
    deliveryDateFrom: "2026-12-12",
    deliveryDateTo: "2026-12-13",
  });
  const appliedRequests = orderFilterRequests.length;
  await filtersButton.tap();
  await orderFilters.getByRole("button", { name: "Réinitialiser", exact: true }).tap();
  await expect(orderFilters.getByRole("button", { name: "Toutes", exact: true })).toHaveAttribute("aria-pressed", "true");
  expect(orderFilterRequests).toHaveLength(appliedRequests);
  await orderFilters.getByRole("button", { name: "Voir les résultats" }).tap();
  await expect(card).toBeVisible();
  await expect(filtersButton).toHaveAccessibleName("Filtres");
  await page.clock.setFixedTime(new Date(dateBeforeFilters));

  await findOrder.fill("absente");
  await expect(page.getByText("Aucun résultat", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Réinitialiser les filtres" }).click();
  await expect(card).toBeVisible();

  // La liste garde filtres et page au retour d'une fiche, et dit les dates en clair
  const pagedList = /\/fixture-api\/admin\/orders\?/;
  const pagedRequests = [];
  await page.route(pagedList, route => {
    const query = Object.fromEntries(new URL(route.request().url()).searchParams);
    pagedRequests.push(query);
    return route.fulfill({ json: { data: [{ ...order, deliveryDate: "2026-12-13", status: "DRAFT", customerEmail: "prenom.nom-tres-long@exemple-boutique.test" }], total: 26, page: Number(query.page), limit: 10 } });
  });
  await page.setViewportSize({ width: 1280, height: 800 });
  // 23 h 30 à Tunis : la livraison du lendemain reste « Demain »
  await page.clock.setFixedTime(new Date("2026-12-12T22:30:00Z"));
  await page.goto(origin + "/orders?status=PENDING&page=2");
  const paged = page.getByRole("table");
  await expect(paged).toContainText("Demain, 13 déc.");
  await expect(paged).toContainText("≈ 185,000");
  // Les neuf colonnes tiennent sans défilement horizontal
  await expect.poll(() => paged.evaluate(table => table.scrollWidth <= table.parentElement.clientWidth)).toBe(true);
  await capture(page, "liste-paginee-bureau.png");
  await expect(page.getByText("11–20 sur 26 commandes")).toBeVisible();
  expect(pagedRequests.at(-1)).toMatchObject({ status: "PENDING", page: "2" });
  await page.getByRole("button", { name: "Page 3", exact: true }).click();
  await expect(page).toHaveURL(/\/orders\?status=PENDING&page=3$/);
  // Chercher ramène à la première page
  await findOrder.fill("Amira");
  await expect(page).toHaveURL(/\/orders\?search=Amira&status=PENDING$/);
  await page.getByRole("button", { name: "Page 2", exact: true }).click();
  await expect(page).toHaveURL(/page=2$/);
  const reference = paged.getByRole("link", { name: order.orderNumber });
  const back = page.getByRole("link", { name: "Retour aux commandes" });
  await reference.click();
  await expect(back).toHaveAttribute("href", "/orders?search=Amira&status=PENDING&page=2");
  await back.click();
  await expect(findOrder).toHaveValue("Amira");
  await expect(page.getByRole("button", { name: "Page 2", exact: true })).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("combobox", { name: "Statut de commande" })).toContainText("En attente");
  await reference.click();
  await expect(back).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/\/orders\?search=Amira&status=PENDING&page=2$/);
  await expect(findOrder).toHaveValue("Amira");

  // Ouvrir une commande juste après avoir tapé : la recherche différée n'annule pas la navigation
  // Le préchargement de la fiche se termine d'abord : seule la navigation est ralentie
  await page.goto(origin + "/orders?status=PENDING", { waitUntil: "networkidle" });
  await expect(reference).toBeVisible();
  const fiche = url => url.pathname === "/orders/pilot";
  await page.route(fiche, async route => {
    await new Promise(resolve => setTimeout(resolve, 1500));
    await route.continue();
  });
  await findOrder.fill("Amira");
  await reference.click();
  await expect(page).toHaveURL(/\/orders\/pilot$/);
  await expect(back).toHaveAttribute("href", "/orders?search=Amira&status=PENDING");
  await page.unroute(fiche);
  await back.click();
  await expect(findOrder).toHaveValue("Amira");

  // Les treize entrées du menu tiennent à 1280 × 800
  await expect(navigation.getByRole("link")).toHaveCount(13);
  await expect.poll(() => navigation.evaluate(menu => menu.scrollHeight <= menu.clientHeight)).toBe(true);
  await capture(page, "menu-bureau.png");

  // Les compteurs du tableau de bord ouvrent la liste filtrée
  await page.getByRole("link", { name: "Tableau de bord", exact: true }).click();
  await page.getByRole("link", { name: "Voir les commandes du jour" }).click();
  await expect(page).toHaveURL(/\/orders\?delivery=today&todo=1$/);
  await expect(page.getByRole("button", { name: "À livrer", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect.poll(() => pagedRequests.at(-1)).toMatchObject({ toDeliver: "true", deliveryDateFrom: "2026-12-12" });
  await page.getByRole("link", { name: "Tableau de bord", exact: true }).click();
  await page.getByRole("link", { name: "Voir les commandes en attente" }).click();
  await expect(page).toHaveURL(/\/orders\?status=PENDING$/);
  await page.unroute(pagedList);
  await page.clock.setFixedTime(new Date(dateBeforeFilters));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(origin + "/orders");
  await card.click();
  const summary = page.getByRole("region", { name: "Paiements de la commande" });
  await expect(summary).toContainText("Encaissé 80,000 TND sur 185,000 TND");
  await expect(summary).toContainText("105,000 TND");
  await expect(summary).toContainText("Acompte");
  const detailSections = [
    page.getByRole("region", { name: "Suivi de commande" }),
    page.getByRole("region", { name: "Paiements de la commande" }),
    page.getByRole("region", { name: "Client et retrait" }),
    page.getByRole("region", { name: "Articles" }),
  ];
  const [statusSection, , , itemsSection] = detailSections;
  const timeline = page.getByRole("region", { name: "Historique de la commande" });
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Commande n° 1284");
  await expect(page.getByText(`BR-TEST-1284 · ${order.customerName}`)).toBeVisible();
  // La somme et le geste d’encaissement ne sont écrits qu’une fois
  const onceEach = async () => {
    await expect(page.getByText("Reste à payer", { exact: true })).toHaveCount(1);
    await expect(page.getByRole("button", { name: "Encaisser", exact: true })).toHaveCount(1);
  };
  await onceEach();
  await expect(page.getByRole("link", { name: "Retour aux commandes" })).toHaveAttribute("href", "/orders");
  await expect(statusSection.getByRole("link", { name: "Appeler 20000000" })).toHaveAttribute("href", "tel:20000000");
  await expect(itemsSection).toContainText("Composition personnalisée");
  await expect(timeline.locator('[aria-current="step"]')).toContainText("Confirmée");
  await expect.poll(async () => {
    const bounds = await Promise.all(detailSections.map(region => region.boundingBox()));
    return bounds.every((box, index) => index === 0 || box.y >= bounds[index - 1].y + bounds[index - 1].height);
  }).toBe(true);
  await capture(page, "detail-commande-mobile.png", true);
  await page.setViewportSize({ width: 1280, height: 980 });
  await expect.poll(async () => {
    const [status, payments, client] = await Promise.all(detailSections.slice(0, 3).map(region => region.boundingBox()));
    return status && payments && client && client.y > status.y &&
      Math.abs(payments.y - status.y) <= 1 && payments.x > status.x + status.width;
  }).toBe(true);
  await onceEach();
  await capture(page, "detail-commande-bureau.png", true);
  await page.setViewportSize({ width: 820, height: 1180 });
  await capture(page, "detail-acompte-tablette.png", true);

  for (const scenario of ["sans acompte", "avec acompte", "échec acompte"]) {
    await page.setViewportSize(scenario === "sans acompte" ? { width: 1280, height: 900 } : { width: 390, height: 844 });
    await page.goto(origin + "/orders");
    await page.addStyleTag({ content: "nextjs-portal { display: none !important; }" });
    await reservation.click();
    const dialog = page.getByRole("dialog", { name: "Nouvelle réservation" });
    if (scenario !== "sans acompte") {
      await expect.poll(() => dialog.evaluate(element => {
        const rect = element.getBoundingClientRect();
        return Math.abs(rect.top) <= 1 && Math.abs(rect.left) <= 1 &&
          Math.abs(rect.right - window.innerWidth) <= 1 && Math.abs(rect.bottom - window.innerHeight) <= 1;
      })).toBe(true);
      await expect(dialog.getByRole("progressbar")).toHaveAttribute("value", "1");
    }
    await dialog.getByLabel("Nom complet").fill(order.customerName);
    await dialog.getByRole("textbox", { name: "Téléphone", exact: true }).fill(order.customerPhone);
    const delivery = scenario === "avec acompte";
    const originGroup = dialog.getByRole("group", { name: "Origine", exact: true });
    await expect(originGroup.getByRole("radio", { name: "Téléphone", exact: true })).toBeChecked();
    if (delivery) {
      const email = dialog.getByRole("textbox", { name: "E-mail (facultatif)" });
      await email.fill("invalide");
      await dialog.getByRole("button", { name: "Continuer" }).click();
      await expect(email).toHaveAccessibleDescription("Adresse e-mail invalide");
      await email.fill("client@example.com");
      await originGroup.getByRole("radio", { name: "Téléphone", exact: true }).press("ArrowRight");
      await expect(originGroup.getByRole("radio", { name: "En boutique" })).toBeChecked();
    }
    if (delivery) await capture(page, "reservation-client-mobile.png");
    await dialog.getByRole("button", { name: "Continuer" }).click();
    await expect(dialog.getByRole("heading", { name: "Date et livraison" })).toBeFocused();
    if (delivery) {
      await dialog.getByRole("group", { name: "Zone", exact: true }).getByText("Houmt Souk · 5,000", { exact: true }).click();
      await expect(dialog.locator("aside")).toContainText("Houmt Souk · 5,000 TND");
    } else {
      const mode = dialog.getByRole("group", { name: "Mode de remise" });
      await mode.getByText("Retrait en boutique", { exact: true }).click();
      await expect(mode.getByRole("radio", { name: "Retrait en boutique" })).toBeChecked();
    }
    // Aujourd’hui, les deux jours suivants par leur nom, puis « Autre date »
    const dates = dialog.getByRole("group", { name: "Date", exact: true });
    await expect(dates.getByRole("radio")).toHaveCount(4);
    const nextDay = dates.locator("label").nth(1);
    await nextDay.click();
    await dates.getByText("Autre date", { exact: true }).click();
    const dateField = dialog.getByLabel("Date prévue");
    await expect(dateField).toBeFocused();
    const tomorrow = await dateField.inputValue();
    expect(tomorrow).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    const customDate = scenario === "échec acompte";
    let chosenDate = tomorrow;
    if (customDate) {
      const nextDate = new Date(tomorrow);
      nextDate.setUTCDate(nextDate.getUTCDate() + 1);
      chosenDate = nextDate.toISOString().slice(0, 10);
      await dateField.fill(chosenDate);
    } else {
      await nextDay.click();
      await expect(dateField).toHaveCount(0);
    }
    if (delivery) await capture(page, "reservation-livraison-mobile.png");
    await dialog.getByRole("button", { name: "Continuer" }).click();
    await dialog.getByRole("button", { name: "Retour" }).click();
    if (customDate) await expect(dateField).toHaveValue(chosenDate);
    await expect(dates.getByRole("radio").nth(customDate ? 3 : 1)).toBeChecked();
    await dialog.getByRole("button", { name: "Continuer" }).click();
    if (scenario !== "sans acompte") {
      await dialog.getByText("Encaisser un acompte", { exact: true }).click();
      await expect(dialog.getByRole("checkbox", { name: "Encaisser un acompte", exact: true })).toBeChecked();
      const amount = dialog.getByLabel("Montant (TND)");
      await amount.fill("50.120");
      const methods = dialog.getByRole("group", { name: "Moyen de paiement" });
      const cash = methods.getByRole("radio", { name: "Espèces", exact: true });
      await expect(cash).toBeChecked();
      if (delivery) {
        await expect(methods.getByRole("radio")).toHaveCount(7);
        await cash.press("ArrowRight");
        const card = methods.getByRole("radio", { name: "Virement / versement", exact: true });
        await expect(card).toBeChecked();
        await dialog.getByLabel("Note d’encaissement (facultatif)").fill("Terminal comptoir");
        await dialog.getByRole("button", { name: "Retour" }).click();
        await dialog.getByRole("button", { name: "Continuer" }).click();
        await expect(card).toBeChecked();
        await expect(amount).toHaveValue("50.120");
        await page.setViewportSize({ width: 320, height: 740 });
        await expectWithinViewport(methods);
      }
      await expect(dialog.locator("aside")).toContainText(delivery ? "50,120 TND · Virement" : "50,120 TND · Espèces");
    }
    if (scenario === "avec acompte") {
      await expect(dialog.getByRole("progressbar")).toHaveAttribute("value", "3");
      await capture(page, "reservation-acompte-mobile.png");
      await page.setViewportSize({ width: 1280, height: 900 });
      await capture(page, "reservation-acompte.png");
      await page.setViewportSize({ width: 390, height: 844 });
    }
    rejectDeposit = scenario === "échec acompte";
    const before = drafts.length;
    await dialog.getByRole("button", { name: "Créer la réservation" }).click();
    if (rejectDeposit) {
      await expect(dialog.getByRole("alert")).toContainText("Réservation créée");
      await dialog.getByRole("button", { name: "Ouvrir la fiche" }).click();
    }
    await page.waitForURL(/\/orders\/pilot(\?message=RECEIVED)?$/);
    expect(drafts.length).toBe(before + 1);
    expect(drafts.at(-1)).toMatchObject({
      customerPhone: order.customerPhone,
      deliveryDate: chosenDate,
      deliveryType: delivery ? "LIVRAISON" : "MAGASIN",
      orderSource: delivery ? "MAGASIN" : "PHONE",
    });
    if (delivery) expect(drafts.at(-1).deliveryZone).toBe("Houmt Souk");
  }
  expect(deposits).toEqual([
    { amount: 50.120, paymentMethod: "VIREMENT", notes: "Terminal comptoir", shop: "MIDOUN" },
    { amount: 50.120, paymentMethod: "CASH", shop: "MIDOUN" },
  ]);

  await page.goto(origin + "/orders");
  await page.addStyleTag({ content: "nextjs-portal { display: none !important; }" });
  await reservation.click();
  const retryDialog = page.getByRole("dialog", { name: "Nouvelle réservation" });
  await retryDialog.getByLabel("Nom complet").fill(order.customerName);
  await retryDialog.getByRole("textbox", { name: "Téléphone", exact: true }).fill(order.customerPhone);
  await retryDialog.getByRole("button", { name: "Continuer" }).click();
  await retryDialog.getByRole("group", { name: "Mode de remise" }).getByText("Retrait en boutique", { exact: true }).click();
  await retryDialog.getByRole("group", { name: "Date", exact: true }).locator("label").nth(1).click();
  await retryDialog.getByRole("button", { name: "Continuer" }).click();
  const draftCount = drafts.length;
  draftFailures.push("rejected", "network");
  const createReservation = retryDialog.getByRole("button", { name: "Créer la réservation" });
  await createReservation.click();
  await expect(retryDialog.getByRole("alert")).toHaveText("Date de livraison indisponible");
  await expect(createReservation).toBeEnabled();
  await createReservation.click();
  await expect(retryDialog.getByRole("alert")).toContainText("La réservation existe peut-être déjà");
  await expect(createReservation).toHaveCount(0);
  await expect(retryDialog.getByRole("button", { name: "Retour", exact: true })).toHaveCount(0);
  await retryDialog.getByRole("button", { name: "Vérifier dans les commandes" }).click();
  await expect(retryDialog).toBeHidden();
  await expect(page).toHaveURL(/\/orders$/);
  await expect(page.getByRole("link").and(page.locator('a[href="/orders/recovered"]'))).toBeVisible();
  expect(drafts).toHaveLength(draftCount + 2);
  recoveredReservation = null;
  rejectDeposit = false;

  await page.setViewportSize({ width: 820, height: 1180 });
  await page.goto(origin + "/orders/preorder");
  await page.setViewportSize({ width: 390, height: 844 });
  const depositTrigger = page.getByRole("button", { name: "Enregistrer un acompte", exact: true });
  await depositTrigger.click();
  const depositSheet = page.getByRole("dialog", { name: "Enregistrer un acompte" });
  const atBottom = dialog => dialog.evaluate(element => {
    const rect = element.getBoundingClientRect();
    return Math.abs(rect.bottom - window.innerHeight) <= 1 && Math.abs(rect.left) <= 1 &&
      Math.abs(rect.right - window.innerWidth) <= 1;
  });
  await expect.poll(() => atBottom(depositSheet)).toBe(true);
  await expect(depositSheet.getByRole("radio", { name: "Espèces", exact: true })).toBeChecked();
  await capture(page, "acompte-fiche-mobile.png");
  await page.keyboard.press("Escape");
  await expect(depositSheet).toBeHidden();
  await expect(depositTrigger).toBeFocused();
  await page.setViewportSize({ width: 820, height: 1180 });
  const confirmationTrigger = page.getByRole("link", { name: "Choisir les articles et confirmer" });
  await confirmationTrigger.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/orders\/preorder\/confirm$/);
  const confirmationPage = page.getByRole("main");
  await expect(confirmationPage.getByRole("heading", { name: "Confirmer la pré-commande" })).toBeVisible();
  await confirmationPage.getByRole("button", { name: "Retour à la commande" }).tap();
  await expect(page).toHaveURL(/\/orders\/preorder$/);
  expect(confirmations).toHaveLength(0);
  await confirmationTrigger.tap();
  await expectWithinViewport(confirmationPage.getByRole("heading", { name: "Confirmer la pré-commande" }));
  const steps = confirmationPage.getByRole("list", { name: "Étapes de confirmation" }).getByRole("listitem");
  await expect(steps.first()).toHaveAttribute("aria-current", "step");
  const articlesStep = confirmationPage.getByRole("heading", { name: "Choix des articles", exact: true });
  const paymentStep = confirmationPage.getByRole("heading", { name: "Paiement", exact: true });
  await confirmationPage.getByRole("button", { name: "Continuer" }).tap();
  await expect(confirmationPage.getByText("Ajoutez au moins un article")).toBeVisible();
  await confirmationPage.getByRole("textbox", { name: "Rechercher un bouquet" }).fill("lys");
  await confirmationPage.getByRole("button", { name: /Lys royal.*75,000/ }).click();
  await expect(confirmationPage.getByText("Ajoutez au moins un article")).toBeHidden();
  await confirmationPage.getByRole("button", { name: "Augmenter la quantité de Lys royal" }).click();
  await page.setViewportSize({ width: 1440, height: 1000 });
  await capture(page, "confirmation-articles-bureau.png");
  await page.setViewportSize({ width: 820, height: 1180 });
  await confirmationPage.getByRole("button", { name: "Continuer" }).tap();
  await expect(paymentStep).toBeFocused();
  await expect(steps.last()).toHaveAttribute("aria-current", "step");
  const discountChoices = confirmationPage.getByRole("group", { name: "Unité de remise" });
  const amountDiscount = discountChoices.getByRole("radio", { name: "TND", exact: true });
  const percentDiscount = discountChoices.getByRole("radio", { name: "%", exact: true });
  await expect(amountDiscount).toBeChecked();
  await amountDiscount.press("ArrowRight");
  await expect(percentDiscount).toBeChecked();
  await confirmationPage.getByLabel("Remise sur les articles (facultatif)").fill("10");
  await confirmationPage.getByLabel("Motif de la remise (facultatif)").fill("Cliente fidèle");
  const collection = confirmationPage.getByRole("group", { name: "Encaissement", exact: true });
  const paymentMethods = confirmationPage.getByRole("group", { name: "Moyen de paiement", exact: true });
  const confirmationCash = paymentMethods.getByRole("radio", { name: "Espèces", exact: true });
  const confirmationCard = paymentMethods.getByRole("radio", { name: "Virement / versement", exact: true });
  await expect(collection.getByRole("radio", { name: "Aucun nouvel encaissement" })).toBeChecked();
  await expect(paymentMethods).toBeHidden();
  await collection.getByText("Encaisser le solde", { exact: true }).click();
  await expect(confirmationPage.locator("aside")).toContainText("125,000 TND");
  await expect(confirmationCash).toBeChecked();
  await confirmationCash.press("ArrowRight");
  await expect(confirmationCard).toBeChecked();
  await collection.getByText("Encaisser une partie du solde", { exact: true }).click();
  await confirmationPage.getByLabel("Montant encaissé (TND)").fill("30");
  await expect(confirmationPage.locator("aside")).toContainText("95,000 TND");
  await confirmationPage.getByRole("button", { name: "Retour", exact: true }).click();
  await expect(articlesStep).toBeFocused();
  await expect(confirmationPage.locator("aside")).toContainText("2 × Lys royal");
  await confirmationPage.getByRole("button", { name: "Continuer" }).click();
  await expect(confirmationPage.getByLabel("Montant encaissé (TND)")).toHaveValue("30");
  await expect(percentDiscount).toBeChecked();
  await expect(collection.getByRole("radio", { name: "Encaisser une partie du solde" })).toBeChecked();
  await expect(confirmationCard).toBeChecked();
  await expect(confirmationPage.locator("aside")).toContainText("Virement");
  await capture(page, "confirmation-precommande-tablette.png");
  const confirm = confirmationPage.getByRole("button", { name: "Confirmer la commande" });
  await page.setViewportSize({ width: 320, height: 740 });
  await expectWithinViewport(confirm);
  await expectWithinViewport(paymentMethods);
  await expect.poll(async () => {
    const summary = await confirmationPage.locator("aside").boundingBox();
    const button = await confirm.boundingBox();
    return Boolean(summary && button && summary.y + summary.height <= button.y);
  }).toBe(true);
  await capture(page, "confirmation-paiement-mobile.png", true);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await capture(page, "confirmation-precommande.png");
  await confirm.click();
  await expect(confirmationPage.getByRole("alert")).toContainText("Stock insuffisant");
  await expect(page).toHaveURL(/\/orders\/preorder\/confirm$/);
  await expect(confirmationPage.getByLabel("Montant encaissé (TND)")).toHaveValue("30");
  await confirm.dblclick();
  await expect(page).toHaveURL(/\/orders\/preorder$/);
  await expect(page.getByRole("link", { name: "Choisir les articles et confirmer" })).toBeHidden();
  await page.getByRole("region", { name: "Historique de la commande" }).getByText("Suivi", { exact: true }).click();
  const confirmationTimeline = page.getByRole("list", { name: "Étapes de la commande" });
  await expect(confirmationTimeline.locator("time")).toHaveCount(2);
  await expect(confirmationTimeline.locator('[aria-current="step"] time')).toHaveAttribute("datetime", "2026-12-09T12:30:00Z");
  expect(confirmations).toHaveLength(2);
  expect(confirmations[1]).toMatchObject({
    items: [{ bouquetId: bouquet.id, quantity: 2, unitPrice: 75 }],
    paymentAmount: 30,
    paymentMethod: "VIREMENT",
    paymentStatus: "PARTIAL",
    discountAmount: 15,
    discountNotes: "Cliente fidèle",
  });
  await page.goto(origin + "/orders/preorder/confirm");
  await expect(page.getByRole("heading", { name: "Confirmation indisponible" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Confirmer la commande" })).toHaveCount(0);
  await page.getByRole("link", { name: "Retour à la commande" }).click();
  await expect(page).toHaveURL(/\/orders\/preorder$/);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(origin + "/orders");
  await page.addStyleTag({ content: "nextjs-portal { display: none !important; }" });
  await walkIn.click();
  const cashier = page.getByRole("dialog", { name: "Commande sur place" });
  const saleProgress = cashier.getByRole("progressbar");
  await expect(saleProgress).toHaveAttribute("value", "1");
  await expect.poll(() => cashier.evaluate(element => {
    const rect = element.getBoundingClientRect();
    return Math.abs(rect.top) <= 1 && Math.abs(rect.left) <= 1 &&
      Math.abs(rect.right - window.innerWidth) <= 1 && Math.abs(rect.bottom - window.innerHeight) <= 1;
  })).toBe(true);
  const origins = cashier.getByRole("group", { name: "Origine de la commande" });
  const inStore = origins.getByRole("radio", { name: "En magasin", exact: true });
  await expect(inStore).toBeChecked();
  await inStore.press("ArrowLeft");
  await expect(origins.getByRole("radio", { name: "Téléphone", exact: true })).toBeChecked();
  await cashier.getByLabel("Nom du client").fill("Cliente comptoir");
  await cashier.getByRole("textbox", { name: "Téléphone", exact: true }).fill("20334455");
  const customerEmail = cashier.getByRole("textbox", { name: /E-mail/ });
  await customerEmail.fill("client@");
  const next = cashier.getByRole("button", { name: "Continuer" });
  await next.click();
  await expect(saleProgress).toHaveAttribute("value", "1");
  await expect(customerEmail).toHaveAttribute("aria-invalid", "true");
  await expect(cashier.getByText("Adresse e-mail invalide", { exact: true })).toBeVisible();
  await capture(page, "vente-sur-place-client-mobile.png");
  await customerEmail.clear();
  await expect(customerEmail).toHaveAttribute("aria-invalid", "false");
  await next.click();
  await expect(cashier.getByRole("heading", { name: "Livraison", exact: true })).toBeFocused();
  await expect(saleProgress).toHaveAttribute("value", "2");
  const modesOfDelivery = cashier.getByRole("group", { name: "Mode de remise" });
  await expect(modesOfDelivery.getByRole("radio", { name: "Retrait en magasin", exact: true })).toBeChecked();
  const dateChoices = cashier.getByRole("group", { name: "Date", exact: true });
  await expect(dateChoices.getByRole("radio", { name: "Aujourd’hui", exact: true })).toBeChecked();
  const dateField = cashier.getByLabel("Date prévue");
  const today = await dateField.inputValue();
  await modesOfDelivery.getByText("Livraison", { exact: true }).click();
  await next.click();
  await expect(saleProgress).toHaveAttribute("value", "2");
  await expect(cashier.getByText("La zone de livraison est requise", { exact: true })).toBeVisible();
  const deliveryZone = cashier.getByRole("group", { name: "Zone de livraison", exact: true });
  await deliveryZone.getByText("Houmt Souk · 5,000", { exact: true }).click();
  await cashier.getByLabel("Adresse (facultatif)").fill("8 rue des Oliviers");
  await expect(cashier.getByText("La zone de livraison est requise", { exact: true })).toBeHidden();
  await dateChoices.getByText("Demain", { exact: true }).click();
  const tomorrow = new Date(today + "T12:00:00Z");
  tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
  await expect(dateField).toHaveValue(tomorrow.toISOString().slice(0, 10));
  await dateChoices.getByText("Autre date", { exact: true }).click();
  const customDate = new Date(tomorrow);
  customDate.setUTCDate(customDate.getUTCDate() + 3);
  const date = customDate.toISOString().slice(0, 10);
  await dateField.fill(date);
  await expect(dateChoices.getByRole("radio", { name: "Autre date", exact: true })).toBeChecked();
  await cashier.getByRole("button", { name: "Retour", exact: true }).click();
  await expect(cashier.getByLabel("Nom du client")).toHaveValue("Cliente comptoir");
  await expect(origins.getByRole("radio", { name: "Téléphone", exact: true })).toBeChecked();
  await origins.getByText("En magasin", { exact: true }).click();
  await next.click();
  await expect(cashier.getByRole("heading", { name: "Livraison", exact: true })).toBeFocused();
  await expect(modesOfDelivery.getByRole("radio", { name: "Livraison", exact: true })).toBeChecked();
  await expect(deliveryZone.getByRole("radio", { name: "Houmt Souk · 5,000", exact: true })).toBeChecked();
  await expect(cashier.getByLabel("Adresse (facultatif)")).toHaveValue("8 rue des Oliviers");
  await expect(dateField).toHaveValue(date);
  await expect(dateChoices.getByRole("radio", { name: "Autre date", exact: true })).toBeChecked();
  await capture(page, "vente-sur-place-livraison-mobile.png");
  await next.click();
  await expect(cashier.getByRole("heading", { name: "Articles", exact: true })).toBeFocused();
  await expect(saleProgress).toHaveAttribute("value", "3");
  await cashier.getByRole("textbox", { name: "Rechercher un bouquet" }).fill("lys");
  await cashier.getByRole("button", { name: /Lys royal.*75,000/ }).click();
  const selection = cashier.getByRole("list", { name: "Articles sélectionnés" });
  await expect(selection).toContainText("Lys royal");
  const modes = cashier.getByRole("group", { name: "Choisir le type d’article" });
  const compositionMode = modes.getByRole("button", { name: "Composition", exact: true });
  await compositionMode.click();
  await expect(compositionMode).toHaveAttribute("aria-pressed", "true");
  await expect(selection).toContainText("Lys royal");
  await cashier.getByRole("textbox", { name: "Rechercher un produit" }).fill("rose");
  await cashier.getByRole("button", { name: /Rose rouge.*Ajouter/ }).click();
  const componentList = cashier.getByRole("list", { name: "Produits de la composition" });
  await expect(componentList).toContainText("2,500 TND");
  await page.setViewportSize({ width: 320, height: 680 });
  const addRose = componentList.getByRole("button", { name: "Augmenter la quantité de Rose rouge" });
  await expectWithinViewport(addRose);
  await addRose.click();
  await expect(componentList).toContainText("5,000 TND");
  await cashier.getByRole("textbox", { name: "Nom de l’article dans la commande" }).fill("Composition de recette");
  await page.setViewportSize({ width: 390, height: 844 });
  await capture(page, "vente-composition-mobile.png");
  await cashier.getByRole("button", { name: "Ajouter à la commande", exact: true }).click();
  await expect(selection).toContainText("Composition de recette");
  await selection.getByRole("button", { name: "Retirer Composition de recette" }).click();
  await expect(selection).not.toContainText("Composition de recette");
  await modes.getByRole("button", { name: "Bouquets", exact: true }).click();
  await expect(selection).toContainText("Lys royal");
  await capture(page, "vente-sur-place-articles-mobile.png");
  await next.click();
  await expect(cashier.getByRole("heading", { name: "Paiement", exact: true })).toBeFocused();
  await expect(saleProgress).toHaveAttribute("value", "4");
  expect(walkInRequests).toHaveLength(0);
  const statuses = cashier.getByRole("group", { name: "Statut du paiement" });
  const unpaid = statuses.getByRole("radio", { name: "Non payé", exact: true });
  const partial = statuses.getByRole("radio", { name: "Partiel", exact: true });
  const amounts = cashier.getByLabel("Montants du paiement");
  const balance = amounts.locator("div").filter({ hasText: "Reste à payer" });
  const balanceAmount = balance.locator("dd");
  await expect(unpaid).toBeChecked();
  await expect(balanceAmount).toHaveText("80,000 TND");
  await statuses.getByText("Payé", { exact: true }).click();
  await expect(balanceAmount).toHaveText("0,000 TND");
  await statuses.getByRole("radio", { name: "Payé", exact: true }).press("ArrowLeft");
  await expect(partial).toBeChecked();
  const walkInMethods = cashier.getByRole("group", { name: "Moyen de paiement", exact: true });
  const walkInTransfer = walkInMethods.getByRole("radio", { name: "Virement / versement", exact: true });
  await walkInMethods.getByText("Virement / versement", { exact: true }).click();
  await cashier.getByLabel("Montant reçu (TND)").fill("30");
  const units = cashier.getByRole("group", { name: "Unité de la remise" });
  const discountInput = cashier.getByLabel("Valeur de la remise");
  await discountInput.fill("5");
  await expect(balanceAmount).toHaveText("45,000 TND");
  await units.getByText("%", { exact: true }).click();
  await expect(units.getByRole("radio", { name: "%", exact: true })).toBeChecked();
  await expect(discountInput).toHaveValue("");
  await discountInput.fill("10");
  await expect(balanceAmount).toHaveText("42,500 TND");
  await cashier.getByLabel("Motif de la remise (facultatif)").fill("Geste commercial");
  await cashier.getByRole("button", { name: "Retour", exact: true }).click();
  await expect(cashier.locator("aside")).toContainText("1 × Lys royal");
  await next.click();
  await expect(walkInTransfer).toBeChecked();
  await expect(cashier.getByLabel("Montant reçu (TND)")).toHaveValue("30");
  await expect(partial).toBeChecked();
  await expect(units.getByRole("radio", { name: "%", exact: true })).toBeChecked();
  await expect(discountInput).toHaveValue("10");
  await expect(balanceAmount).toHaveText("42,500 TND");
  expect(walkInRequests).toHaveLength(0);
  await page.setViewportSize({ width: 320, height: 680 });
  const createSale = cashier.getByRole("button", { name: "Créer la commande" });
  await expectWithinViewport(createSale);
  await expect.poll(() => balance.evaluate(row => {
    const body = row.closest(".overflow-y-auto");
    const footer = row.closest("[role=dialog]").querySelector("footer");
    body.scrollTop = body.scrollHeight;
    const bounds = row.getBoundingClientRect();
    return bounds.top >= body.getBoundingClientRect().top
      && bounds.bottom <= footer.getBoundingClientRect().top;
  })).toBe(true);
  await capture(page, "vente-sur-place-solde-320.png");
  await expect.poll(() => createSale.evaluate(button => {
    const rect = button.getBoundingClientRect();
    return rect.bottom > window.innerHeight - 24 && rect.bottom <= window.innerHeight;
  })).toBe(true);
  await page.setViewportSize({ width: 390, height: 844 });
  await capture(page, "vente-sur-place-mobile.png");
  await page.setViewportSize({ width: 1440, height: 1000 });
  await capture(page, "vente-sur-place-bureau.png", true);
  await cashier.getByRole("button", { name: "Créer la commande" }).dblclick();
  await page.waitForURL("**/orders/walk-in");
  expect(walkInRequests).toHaveLength(1);
  expect(walkInRequests[0]).toMatchObject({
    orderSource: "MAGASIN", deliveryType: "LIVRAISON", deliveryZone: "Houmt Souk", deliveryDate: date,
    items: [{ bouquetId: bouquet.id, quantity: 1, unitPrice: 75 }],
    paymentStatus: "PARTIAL", paymentAmount: 30, paymentMethod: "VIREMENT", discountAmount: 7.5,
    discountNotes: "Geste commercial", deliveryAddress: "8 rue des Oliviers",
  });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(origin + "/orders/pilot");
  const paymentPanel = page.getByRole("region", { name: "Paiements de la commande" });
  await paymentPanel.getByRole("button", { name: "Appliquer une remise" }).click();
  const discountDialog = page.getByRole("dialog", { name: "Appliquer une remise" });
  await expect.poll(() => atBottom(discountDialog)).toBe(true);
  await discountDialog.getByText("%", { exact: true }).click();
  await expect(discountDialog.getByRole("radio", { name: "%", exact: true })).toBeChecked();
  await discountDialog.getByLabel("Valeur de la remise").fill("100");
  await expect(discountDialog.getByRole("alert")).toContainText("La remise dépasse le reste à payer");
  await discountDialog.getByLabel("Valeur de la remise").fill("10");
  await expect(discountDialog.locator("dl")).toContainText("17,500 TND");
  await expect(discountDialog.locator("dl")).toContainText("87,500 TND");
  await capture(page, "remise-mobile.png");
  await discountDialog.getByRole("button", { name: "Appliquer la remise" }).click();
  await expect(paymentPanel).toContainText("87,500 TND");

  const paymentTrigger = paymentPanel.getByRole("button", { name: "Encaisser", exact: true });
  await paymentTrigger.click();
  const paymentDialog = page.getByRole("dialog", { name: "Encaisser", exact: true });
  await expect(page.locator("[data-sonner-toaster]").first()).toHaveCSS("z-index", "49");
  await paymentDialog.getByLabel("Montant reçu (TND)").fill("30");
  await page.setViewportSize({ width: 320, height: 680 });
  await expect.poll(() => atBottom(paymentDialog)).toBe(true);
  await expectWithinViewport(paymentDialog.getByRole("button", { name: "Encaisser", exact: true }));
  await page.setViewportSize({ width: 390, height: 844 });
  const cash = paymentDialog.getByRole("radio", { name: "Espèces", exact: true });
  await cash.focus();
  await page.keyboard.press("ArrowRight");
  await expect(paymentDialog.getByRole("radio", { name: "Virement / versement", exact: true })).toBeChecked();
  await capture(page, "paiement-fiche-mobile.png");
  await page.setViewportSize({ width: 1280, height: 960 });
  await expect.poll(() => paymentDialog.evaluate(element => {
    const rect = element.getBoundingClientRect();
    return rect.top > 0 && rect.bottom < window.innerHeight && Math.abs(rect.left + rect.width / 2 - window.innerWidth / 2) <= 1;
  })).toBe(true);
  await capture(page, "paiement-fiche-bureau.png");
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(paymentDialog.getByText(/Nouveau solde/)).toContainText("57,500 TND");
  await paymentDialog.getByRole("button", { name: "Encaisser", exact: true }).dblclick();
  await expect(paymentDialog).toBeHidden();
  await expect(paymentTrigger).toBeFocused();
  await expect(paymentPanel).toContainText("57,500 TND");
  await paymentPanel.getByText("2 encaissements", { exact: false }).click();
  await expect(paymentPanel).toContainText("Paiement · Virement");
  expect(paymentRequests).toHaveLength(1);
  expect(paymentRequests[0]).toMatchObject({ amount: 30, paymentMethod: "VIREMENT", paymentStatus: "PARTIAL" });

  const cancelOrder = page.getByRole("button", { name: "Annuler la commande", exact: true });
  await cancelOrder.click();
  const cancellation = page.getByRole("dialog", { name: "Annuler la commande" });
  await expect(cancellation).toContainText("BR-TEST-1284");
  await cancellation.getByRole("button", { name: "Garder la commande" }).click();
  await expect(cancellation).toBeHidden();
  await expect(cancelOrder).toBeFocused();
  expect(statusRequests).toHaveLength(0);
  const statusNote = statusSection.getByRole("textbox", { name: "Note du changement de statut (facultatif)" });
  await statusSection.getByText("Ajouter une note", { exact: true }).click();
  await statusNote.fill("  Préparer avant 16 h  ");
  await statusSection.getByRole("button", { name: "Passer en préparation", exact: true }).dblclick();
  const step = page.getByRole("region", { name: "Historique de la commande" }).locator('[aria-current="step"]');
  await expect(step).toContainText("En préparation");
  await expect(statusSection.getByRole("button", { name: "Marquer prête à retirer", exact: true })).toBeVisible();
  await expect(step).toContainText("Préparer avant 16 h");
  await expect(statusNote).toHaveValue("");
  expect(statusRequests).toEqual([{ status: "PREPARING", notes: "Préparer avant 16 h" }]);
  await cancelOrder.click();
  // Préparation commencée : aucun choix par défaut, le bouton dit ce qui manque
  const confirmCancel = cancellation.getByRole("button", { name: /^Annul/ });
  await confirmCancel.click();
  await expect(cancellation.getByRole("alert")).toHaveText("Choisissez ce que deviennent les fleurs");
  await cancellation.getByRole("radio", { name: "Remettre en stock" }).check();
  // De l'argent a été reçu : son sort et un motif sont exigés
  await expect(cancellation).toContainText("Déjà encaissé");
  await expect(cancellation).toContainText("110,000 TND");
  await confirmCancel.click();
  await expect(cancellation.getByRole("alert")).toHaveText("Choisissez ce que devient l’argent");
  await cancellation.getByRole("radio", { name: "Je le rendrai plus tard" }).check();
  await confirmCancel.click();
  await expect(cancellation.getByRole("alert")).toHaveText("Indiquez le motif");
  expect(statusRequests).toHaveLength(1);
  await cancellation.getByRole("textbox", { name: "Motif" }).fill("Cliente absente");
  await capture(page, "annulation-commande-mobile.png");
  await cancellation.getByRole("button", { name: "Annuler · 110,000 TND à rembourser" }).dblclick();
  await expect(cancellation).toBeHidden();
  await expect(step).toContainText("Annulée");
  await expect(cancelOrder).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Historique de la commande" }).getByText("Prête à retirer", { exact: true })).toHaveCount(0);
  await expect(step).toContainText("Cliente absente");
  expect(statusRequests).toEqual([
    { status: "PREPARING", notes: "Préparer avant 16 h" },
    { status: "CANCELLED", stockDisposition: "RETURN",
      refundChoice: "LATER", refundReason: "Cliente absente", refundAmount: 110 },
  ]);

  // Mandat attendu : l'encaisser est l'action principale ; puis la commande se déplace
  let mandate = {
    ...order, id: "mandate", status: "AWAITING_PAYMENT", paymentChoice: "MONEY_TRANSFER", paymentStatus: "PENDING",
    paidAmount: 0, depositAmount: 0, finalAmount: 60, totalAmount: 60, deliveryDate: "2030-01-15",
    slotId: "morning", slotStart: "09:00", slotEnd: "12:00", statusHistory: [],
  };
  const transfer = { id: "t1", service: "WESTERN_UNION", reference: "0000000000", senderName: "Sophie", country: "France", status: "DECLARED", createdAt };
  const collected = [];
  const moves = [];
  let answerMove;
  const moveAnswer = new Promise(resolve => { answerMove = resolve; });
  await page.route("**/fixture-api/admin/orders/mandate**", route => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith("/collect")) {
      collected.push(route.request().postDataJSON());
      if (collected.length === 1) return route.fulfill({ status: 409, json: { message: "Ce mandat est déjà traité" } });
      return route.fulfill({ status: 201, json: { ...transfer, status: "COLLECTED" } });
    }
    if (path.endsWith("/schedule")) {
      moves.push(route.request().postDataJSON());
      return moveAnswer.then(() => route.fulfill({ json: mandate }));
    }
    if (path.endsWith("/transfers")) return route.fulfill({ json: [transfer] });
    if (path.endsWith("/payments") || path.endsWith("/refunds")) return route.fulfill({ json: [] });
    return route.fulfill({ json: mandate });
  });
  await page.route("**/fixture-api/admin/slots/calendar**", route => {
    const date = new URL(route.request().url()).searchParams.get("from");
    const slot = (slotId, startTime, endTime, taken) =>
      ({ slotId, startTime, endTime, taken, capacity: 5, allowsDelivery: true, allowsPickup: true });
    return route.fulfill({ json: [{ date, closed: false, slots: [
      slot("morning", "09:00", "12:00", 2), slot("noon", "14:00", "18:00", 5), slot("evening", "18:00", "21:00", 0),
    ] }] });
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(origin + "/orders/mandate");
  const now = page.getByRole("region", { name: "Suivi de commande" });
  await expect(now.getByRole("button", { name: "Confirmer sans paiement" })).toBeVisible();
  await expect(now.getByRole("button", { name: "Encaisser", exact: true })).toHaveCount(0);
  await capture(page, "fiche-mandat-mobile.png", true);
  await expect(now).toContainText("Mandat Western Union");
  await expect(now.getByRole("button", { name: "Copier" })).toBeVisible();
  await now.getByRole("button", { name: "Encaisser le mandat" }).click();
  const collect = page.getByRole("dialog", { name: "Encaisser le mandat" });
  await collect.getByLabel("Montant remis par l’agence (TND)").fill("50");
  await expect(collect.getByRole("status")).toContainText("il manquera 10,000 TND");
  await collect.getByLabel("Montant remis par l’agence (TND)").fill("65");
  await expect(collect.getByRole("status")).toContainText("5,000 TND seront notés");
  await collect.getByRole("button", { name: "Encaisser 65,000 TND" }).click();
  // Refus de l'API : le message est dans le volet, pas derrière
  await expect(collect.getByRole("alert")).toHaveText("Ce mandat est déjà traité");
  await collect.getByRole("button", { name: "Encaisser 65,000 TND" }).click();
  await expect(collect).toBeHidden();
  expect(collected).toEqual([{ amount: 65, shop: "MIDOUN" }, { amount: 65, shop: "MIDOUN" }]);

  await page.getByRole("button", { name: "Déplacer" }).click();
  const move = page.getByRole("dialog", { name: /^Déplacer n°/ });
  await expect(move.getByRole("button", { name: "Choisir un créneau" })).toBeDisabled();
  await expect(move).toContainText("La date de paiement peut être avancée");
  await expect(move.getByRole("radio", { name: /^9 h/ })).toBeDisabled();
  await move.getByRole("radio", { name: /^14 h/ }).check();
  // Créneau plein : il faut cocher le dépassement
  const confirmMove = move.getByRole("button", { name: /^Déplacer au .* 14 h$/ });
  await expect(confirmMove).toBeDisabled();
  await move.getByRole("radio", { name: /^18 h/ }).check();
  await capture(page, "deplacer-commande-mobile.png", true);
  // Sur ordinateur, un volet collé à droite
  await page.setViewportSize({ width: 1280, height: 900 });
  await expect.poll(() => move.evaluate(panel => {
    const box = panel.getBoundingClientRect();
    return Math.abs(box.right - window.innerWidth) <= 1 && Math.abs(box.top) <= 1 && box.left > window.innerWidth / 2;
  })).toBe(true);
  await capture(page, "deplacer-commande-bureau.png");
  await page.setViewportSize({ width: 390, height: 844 });
  await move.getByRole("button", { name: /^Déplacer au .* 18 h$/ }).click();
  // Envoi en cours : ni Échap ni un appui à côté ne font disparaître la réponse
  await expect(move.getByRole("button", { name: "Fermer" })).toBeDisabled();
  await page.keyboard.press("Escape");
  await page.mouse.click(10, 10);
  await expect(move).toHaveAttribute("data-state", "open");
  answerMove();
  await expect(move).toBeHidden();
  expect(moves).toEqual([{ deliveryDate: "2030-01-15", slotId: "evening" }]);

  // Trop-perçu sur une commande en cours, puis livrée : l'écart à rendre reste affiché
  const money = page.getByRole("region", { name: "Paiements de la commande" });
  for (const status of ["CONFIRMED", "DELIVERED"]) {
    mandate = { ...mandate, status, paymentStatus: "PAID", paidAmount: 65, refundPending: true };
    await page.reload();
    await expect(page.getByText("À rembourser", { exact: true })).toHaveCount(1);
    await expect(money).toContainText("5,000 TND");
    await expect(money).toContainText("Encaissé 65,000 TND sur 60,000 TND");
    await expect(money).not.toContainText("Reste à payer");
    await money.getByRole("button", { name: "Rembourser", exact: true }).click();
    // Le trop-perçu est proposé, pas tout l'encaissé, même après la livraison
    const refund = page.getByRole("dialog");
    await expect(refund.getByLabel(/^Montant/)).toHaveValue("5.00");
    await refund.getByRole("button", { name: "Fermer" }).click();
  }

  // Annulée avec de l'argent à rendre : plus de « reste à payer 0 »
  mandate = { ...mandate, status: "CANCELLED", paidAmount: 67, refundedAmount: 20, refundPending: true };
  await page.reload();
  const owed = page.getByRole("region", { name: "Paiements de la commande" });
  await expect(page.getByText("À rembourser", { exact: true })).toHaveCount(1);
  await expect(owed).toContainText("À rembourser");
  await expect(owed).toContainText("47,000 TND");
  await expect(owed).toContainText("déjà rendu 20,000 TND");
  await expect(owed).not.toContainText("Reste à payer");
  await expect(owed.getByRole("button", { name: "Rembourser", exact: true })).toBeVisible();
  await capture(page, "fiche-remboursement-mobile.png", true);

  // Mandat arrivé sur une commande annulée : elle ne sera pas « Confirmée »
  await now.getByRole("button", { name: "Encaisser le mandat" }).click();
  await expect(collect).not.toContainText("Reste à payer");
  await collect.getByLabel("Montant remis par l’agence (TND)").fill("60");
  await expect(collect.getByRole("status")).toContainText("La commande reste annulée : 60,000 TND seront à rembourser");
  await expect(collect.getByRole("status")).not.toContainText("Confirmée");
  await collect.getByRole("button", { name: "Fermer" }).click();

  await page.setViewportSize({ width: 1280, height: 1000 });
  await page.goto(origin + "/inventory");
  const newProduct = page.getByRole("button", { name: "Nouveau produit", exact: true });
  const stockTitle = page.getByRole("heading", { name: "Produits", level: 1 });
  await expect(stockTitle).toBeVisible();
  await expect(page.getByText("Stock faible · 3 produits")).toBeVisible();
  await expect(page.getByText(/^Rose rouge, .*Papier kraft/)).toBeVisible();
  // Le volet de création : à droite, stock maximum à côté du stock initial
  await newProduct.click();
  const creation = page.getByRole("dialog", { name: "Nouveau produit" });
  await expect.poll(() => creation.evaluate(panel => Math.abs(panel.getBoundingClientRect().right - window.innerWidth) <= 1)).toBe(true);
  await expect.poll(async () => {
    const initial = await creation.getByLabel("Stock initial").boundingBox();
    const maximum = await creation.getByLabel("Stock maximum").boundingBox();
    return initial && maximum && Math.abs(initial.y - maximum.y) <= 1 && maximum.x > initial.x;
  }).toBe(true);
  // L'unité se choisit en pastilles, une seule active
  const unitChoice = creation.getByRole("group", { name: "Unité" });
  await expect(unitChoice.getByRole("button", { pressed: true })).toHaveCount(1);
  const stemUnit = unitChoice.getByRole("button").first();
  await stemUnit.click();
  await expect(stemUnit).toHaveAttribute("aria-pressed", "true");
  await expect(unitChoice.getByRole("button", { pressed: true })).toHaveCount(1);
  await capture(page, "nouveau-produit-bureau.png");
  await page.keyboard.press("Escape");
  await expect(creation).toBeHidden();
  await expect(newProduct).toBeFocused();
  await expect.poll(async () => {
    const title = await stockTitle.boundingBox();
    const button = await newProduct.boundingBox();
    return title && button && button.x > title.x + title.width &&
      button.y < title.y + title.height && button.y + button.height > title.y;
  }).toBe(true);
  const inventoryTable = page.getByRole("table");
  await expect(inventoryTable).toContainText("Stock faible · 18 / 200");
  const roseMeterName = "Niveau de stock · Rose rouge";
  const desktopRoseMeter = inventoryTable.getByRole("meter", { name: roseMeterName });
  await expect(desktopRoseMeter).toHaveAttribute("aria-valuenow", "18");
  await expect(desktopRoseMeter).toHaveAttribute("aria-valuemax", "200");
  await expect(desktopRoseMeter).toHaveAttribute("aria-valuetext", "Stock faible · 18 / 200");
  await expect.poll(() => desktopRoseMeter.evaluate(bar => {
    const rail = bar.getBoundingClientRect().width;
    const fill = bar.firstElementChild.getBoundingClientRect().width;
    return Math.round(fill * 100 / rail);
  })).toBe(9);
  const uncappedRow = inventoryTable.getByRole("row").filter({ hasText: "Eucalyptus" });
  await expect(uncappedRow).toContainText("En stock · 40");
  await expect(uncappedRow.getByRole("meter")).toHaveCount(0);
  await capture(page, "produits-bureau.png", true);
  await page.setViewportSize({ width: 390, height: 844 });
  const mobileStock = page.getByRole("list", { name: "Produits en stock" });
  await expect(mobileStock.getByRole("meter", { name: roseMeterName })).toBeVisible();
  await expect.poll(() => newProduct.evaluate(button => {
    const bounds = button.getBoundingClientRect();
    return bounds.bottom > window.innerHeight - 24 && bounds.bottom <= window.innerHeight &&
      bounds.left >= 0 && bounds.right <= window.innerWidth;
  })).toBe(true);
  await capture(page, "produits-mobile.png");
  await page.setViewportSize({ width: 320, height: 680 });
  await expectWithinViewport(newProduct);
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth === window.innerWidth)).toBe(true);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Filtres", exact: true }).click();
  await page.getByRole("button", { name: "Rupture", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Aucun résultat" })).toBeVisible();
  await page.getByRole("button", { name: "Réinitialiser les filtres", exact: true }).last().click();
  await page.getByRole("button", { name: "Plus de filtres", exact: true }).click();
  const moreFilters = page.getByRole("dialog", { name: "Plus de filtres" });
  await expect(moreFilters.getByRole("combobox", { name: "Tri des produits" })).toBeVisible();
  await moreFilters.getByRole("button", { name: "Indisponibles", exact: true }).click();
  await capture(page, "produits-filtres-mobile.png");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Plus de filtres · 1 actif" })).toBeVisible();
  await page.getByRole("button", { name: /^Réinitialiser les filtres/ }).click();
  const restockButton = page.getByRole("button", { name: "Réapprovisionner Rose rouge" });
  await restockButton.click();
  const stockDialog = page.getByRole("dialog", { name: "Réapprovisionner le stock" });
  await expect.poll(() => stockDialog.evaluate(drawer =>
    Math.abs(drawer.getBoundingClientRect().bottom - window.innerHeight) <= 1
  )).toBe(true);
  await page.keyboard.press("Escape");
  await expect(stockDialog).toBeHidden();
  await expect(restockButton).toBeFocused();
  await restockButton.click();
  await stockDialog.getByLabel("Quantité à ajouter").fill("183");
  await expect(stockDialog.getByRole("alert")).toContainText("serait dépassé");
  const previewMeter = stockDialog.getByRole("meter", { name: roseMeterName });
  await expect(previewMeter).toHaveAttribute("aria-valuenow", "200");
  await expect(previewMeter).toHaveAttribute("aria-valuetext", "En stock · 201 / 200");
  await stockDialog.getByLabel("Quantité à ajouter").fill("100");
  await expect(stockDialog).toContainText("118 / 200");
  await capture(page, "reapprovisionnement-mobile.png");
  await stockDialog.getByRole("button", { name: "Ajouter au stock" }).dblclick();
  await expect(stockDialog).toBeHidden();
  await expect(mobileStock).toContainText("En stock · 118 / 200");
  await expect(mobileStock.getByRole("meter", { name: roseMeterName })).toHaveAttribute("aria-valuenow", "118");
  await page.getByRole("button", { name: "Voir les mouvements de Rose rouge" }).click();
  const history = page.getByRole("dialog", { name: "Mouvements de stock" });
  await expect(history).toContainText("18 → 118");
  await expect(history).toContainText("+100");
  expect(restocks).toEqual([{ operation: "ADD", quantity: 100 }]);

  await page.setViewportSize({ width: 1280, height: 960 });
  await page.goto(origin + "/bouquets");
  const newBouquet = page.getByRole("button", { name: "Nouveau bouquet", exact: true });
  const bouquetHeading = page.getByRole("heading", { name: "Bouquets", level: 1 });
  await expect.poll(async () => {
    const title = await bouquetHeading.boundingBox();
    const action = await newBouquet.boundingBox();
    return title && action && action.x > title.x + title.width &&
      action.y < title.y + title.height && action.y + action.height > title.y;
  }).toBe(true);
  const catalogTable = page.getByRole("table");
  await expect(catalogTable).toContainText("75,000 TND");
  await expect(catalogTable).toContainText("95,000 TND");
  const winterRow = catalogTable.getByRole("row").filter({ hasText: "Jasmin d’hiver" });
  await expect.poll(async () => {
    const edit = await winterRow.getByRole("button", { name: "Modifier Jasmin d’hiver" }).boundingBox();
    const disable = await winterRow.getByRole("button", { name: "Retirer de la vente · Jasmin d’hiver" }).boundingBox();
    return edit && disable && edit.x < disable.x && Math.abs(edit.y - disable.y) <= 1;
  }).toBe(true);
  const bouquetPages = page.getByRole("navigation", { name: "Pages des bouquets" });
  await expect(bouquetPages.getByRole("button", { name: "Page 1", exact: true })).toHaveAttribute("aria-current", "page");
  await capture(page, "bouquets-bureau.png", true);
  await bouquetPages.getByRole("button", { name: "Page 2", exact: true }).click();
  await expect(catalogTable).toContainText("Jardin d’hiver");
  await expect(bouquetPages.getByRole("button", { name: "Page 2", exact: true })).toHaveAttribute("aria-current", "page");
  await bouquetPages.getByRole("button", { name: "Page précédente", exact: true }).click();
  await expect(catalogTable).toContainText("Jasmin d’hiver");
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.setViewportSize({ width: 390, height: 844 });
  const cards = page.getByRole("list", { name: "Catalogue des bouquets" });
  await expect(cards).toContainText("Jasmin d’hiver");
  await expect.poll(() => newBouquet.evaluate(button => {
    const rect = button.getBoundingClientRect();
    return rect.bottom > window.innerHeight - 24 && rect.bottom <= window.innerHeight;
  })).toBe(true);
  await capture(page, "bouquets-mobile.png");
  await page.setViewportSize({ width: 320, height: 680 });
  await expectWithinViewport(newBouquet);
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth === window.innerWidth)).toBe(true);
  await page.setViewportSize({ width: 390, height: 844 });
  const bouquetFiltersButton = page.getByRole("button", { name: "Filtres", exact: true });
  await bouquetFiltersButton.click();
  const bouquetFilters = page.getByRole("group", { name: "Disponibilité des bouquets" });
  await bouquetFilters.getByRole("button", { name: "Sur commande", exact: true }).click();
  await expect(cards).toContainText("Lys royal");
  await expect(cards.getByText("Jasmin d’hiver", { exact: true })).toHaveCount(0);
  await bouquetFilters.getByRole("button", { name: "Tous", exact: true }).click();
  await expect(cards).toContainText("Jasmin d’hiver");
  await bouquetFiltersButton.click();
  await page.getByRole("textbox", { name: "Rechercher un bouquet" }).fill("tulipe");
  await expect(page.getByRole("heading", { name: "Aucun résultat" })).toBeVisible();
  await page.getByRole("button", { name: "Réinitialiser les filtres" }).click();
  await cards.getByRole("button", { name: "Retirer de la vente · Jasmin d’hiver" }).click();
  const disable = page.getByRole("dialog", { name: "Retirer le bouquet de la vente" });
  expect(catalog[0].status).toBe("available");
  await disable.getByRole("button", { name: "Retirer de la vente" }).click();
  await expect(disable).toBeHidden();
  await expect(cards.getByRole("listitem").filter({ hasText: "Jasmin d’hiver" })).toContainText("Retiré");

  // The Next.js development indicator covers the lower-left action on mobile.
  await page.addStyleTag({ content: "nextjs-portal { display: none !important; }" });
  await newBouquet.click();
  const create = page.getByRole("dialog", { name: "Nouveau bouquet" });
  const bouquetSteps = create.getByRole("list", { name: "Étapes de création" });
  const currentBouquetStep = bouquetSteps.locator('[aria-current="step"]');
  await expect(currentBouquetStep).toHaveText("1. Informations");
  await expect(create.getByRole("button", { name: /^Ajouter une photo/ })).toBeVisible();
  await expect.poll(() => create.evaluate(dialog => {
    const rect = dialog.getBoundingClientRect();
    return Math.abs(rect.left) <= 1 && Math.abs(rect.top) <= 1 &&
      Math.abs(rect.right - window.innerWidth) <= 1 && Math.abs(rect.bottom - window.innerHeight) <= 1;
  })).toBe(true);
  await capture(page, "bouquet-informations-mobile.png");
  await page.keyboard.press("Escape");
  await expect(create).toBeHidden();
  await expect(newBouquet).toBeFocused();
  await newBouquet.click();
  await page.setViewportSize({ width: 1280, height: 960 });
  await expect.poll(() => create.evaluate(dialog => {
    const rect = dialog.getBoundingClientRect();
    return rect.top > 0 && rect.left > 0 && rect.bottom < window.innerHeight &&
      Math.abs((rect.left + rect.right) / 2 - window.innerWidth / 2) <= 1;
  })).toBe(true);
  await capture(page, "bouquet-informations-bureau.png");
  await page.setViewportSize({ width: 320, height: 680 });
  const continueBouquet = create.getByRole("button", { name: "Continuer", exact: true });
  await expectWithinViewport(continueBouquet);
  const footerBounds = () => continueBouquet.evaluate(button => {
    const rect = button.getBoundingClientRect();
    return rect.bottom > window.innerHeight - 24 && rect.bottom <= window.innerHeight;
  });
  await expect.poll(footerBounds).toBe(true);
  await create.getByText("Annoncé au client", { exact: false }).scrollIntoViewIfNeeded();
  await expect.poll(footerBounds).toBe(true);
  await page.setViewportSize({ width: 390, height: 844 });
  await create.getByLabel("Nom du bouquet").fill("Bouquet de recette");
  await create.getByLabel("Description", { exact: true }).fill("Bouquet composé pour la recette");
  await create.getByLabel("Catégorie", { exact: true }).click();
  await page.getByRole("option", { name: "Anniversaire" }).click();
  await create.getByLabel("Prix (TND)", { exact: true }).fill("50");
  const comparePrice = create.getByLabel(/Prix d.origine barré/);
  await comparePrice.fill("40");
  await create.getByRole("button", { name: "Continuer" }).click();
  await expect(create.getByText("Le prix d'origine doit être supérieur au prix")).toBeVisible();
  await comparePrice.fill("65");
  await create.getByRole("button", { name: "Continuer" }).click();
  expect(bouquetWrites).toHaveLength(0);
  await expect(currentBouquetStep).toHaveText("2. Composition (facultative)");
  await expect(bouquetSteps).toBeFocused();
  await expect(create.getByRole("button", { name: "Créer sans composition" })).toBeVisible();
  await create.getByRole("textbox", { name: "Rechercher un produit" }).fill("rose");
  await create.getByRole("button", { name: "Ajouter Rose rouge" }).click();
  const flowerQuantity = create.getByRole("spinbutton", { name: "Quantité de Rose rouge" });
  const reduceFlower = create.getByRole("button", { name: "Diminuer la quantité de Rose rouge" });
  await expect(reduceFlower).toBeDisabled();
  await create.getByRole("button", { name: "Augmenter la quantité de Rose rouge" }).click();
  await expect(flowerQuantity).toHaveValue("2");
  await reduceFlower.click();
  await expect(flowerQuantity).toHaveValue("1");
  await flowerQuantity.fill("3");
  await expect(create).toContainText("Coût des produits · 7,500 TND");
  await create.getByRole("button", { name: "Retour", exact: true }).click();
  await expect(create.getByLabel("Nom du bouquet")).toHaveValue("Bouquet de recette");
  await create.getByRole("button", { name: "Continuer" }).click();
  await expect(create.getByRole("spinbutton", { name: "Quantité de Rose rouge" })).toHaveValue("3");
  await capture(page, "bouquet-composition-mobile.png");
  await page.setViewportSize({ width: 1280, height: 960 });
  await capture(page, "bouquet-composition-bureau.png");
  await page.setViewportSize({ width: 390, height: 844 });
  await create.getByRole("button", { name: "Créer le bouquet" }).dblclick();
  await expect(create).toBeHidden();
  await expect(cards).toContainText("Bouquet de recette");
  expect(bouquetWrites).toHaveLength(1);
  expect(bouquetWrites[0]).toMatchObject({ price: 50, compareAtPrice: 65, compositions: [{ productId: componentId, quantity: 3 }] });

  const creationToast = page.locator("[data-sonner-toast]").filter({ hasText: "Bouquet créé · Bouquet de recette" });
  await expect(creationToast).toBeVisible();
  const adminToaster = page.locator("[data-sonner-toaster]").first();
  await expect(adminToaster).not.toHaveCSS("z-index", "49");
  await page.setViewportSize({ width: 1280, height: 1100 });
  const editButton = page.getByRole("table").getByRole("button", { name: "Modifier Bouquet de recette", exact: true });
  await editButton.click();
  const editBouquet = page.getByRole("dialog", { name: "Modifier « Bouquet de recette »" });
  const editName = editBouquet.getByLabel("Nom du bouquet");
  const editPrice = editBouquet.getByLabel("Prix (TND)", { exact: true });
  const editComparePrice = editBouquet.getByLabel(/Prix d.origine barré/);
  const saveBouquet = editBouquet.getByRole("button", { name: "Enregistrer", exact: true });
  const editPanelBounds = () => editBouquet.evaluate(dialog => {
    const rect = dialog.getBoundingClientRect();
    return Math.abs(rect.top) <= 1 && Math.abs(rect.right - window.innerWidth) <= 1 &&
      Math.abs(rect.bottom - window.innerHeight) <= 1 ? Math.round(rect.width) : 0;
  });
  await expect.poll(editPanelBounds).toBe(520);
  await expect(adminToaster).toHaveCSS("z-index", "49");
  await expect(editBouquet).toHaveCSS("z-index", "50");
  await saveBouquet.click({ trial: true });
  await expect(editName).toHaveValue("Bouquet de recette");
  await expect(editPrice).toHaveValue("50");
  await expect(editComparePrice).toHaveValue("65");
  await expect(editBouquet.getByRole("button", { name: "Rose", exact: true })).toBeVisible();
  await capture(page, "bouquet-modification-bureau.png");
  await page.keyboard.press("Escape");
  await expect(editBouquet).toBeHidden();
  await expect(editButton).toBeFocused();
  await expect.poll(() => page.evaluate(() =>
    Array.from(document.querySelectorAll("[data-sonner-toaster]"))
      .some(toaster => getComputedStyle(toaster).zIndex === "49")
  )).toBe(false);
  expect(bouquetEdits).toHaveLength(0);

  await page.setViewportSize({ width: 320, height: 680 });
  await page.getByRole("list", { name: "Catalogue des bouquets" }).getByRole("button", { name: "Modifier Bouquet de recette", exact: true }).click();
  await expect.poll(editPanelBounds).toBe(320);
  const saveAtBottom = () => saveBouquet.evaluate(button => {
    const rect = button.getBoundingClientRect();
    return rect.left >= 0 && rect.right <= window.innerWidth &&
      rect.bottom > window.innerHeight - 24 && rect.bottom <= window.innerHeight;
  });
  await expect.poll(saveAtBottom).toBe(true);
  await editBouquet.getByText("Annoncé au client", { exact: false }).scrollIntoViewIfNeeded();
  await expect.poll(saveAtBottom).toBe(true);
  await page.setViewportSize({ width: 390, height: 844 });
  await editName.fill("Bouquet de recette modifié");
  await editComparePrice.fill("40");
  await saveBouquet.click();
  await expect(editBouquet.getByText("Le prix d'origine doit être supérieur au prix")).toBeVisible();
  expect(bouquetEdits).toHaveLength(0);
  await capture(page, "bouquet-modification-mobile.png");
  await editComparePrice.clear();
  const roseOption = editBouquet.getByRole("button", { name: "Rose", exact: true });
  await roseOption.click();
  await expect(roseOption).toHaveAttribute("aria-pressed", "true");
  await saveBouquet.dblclick();
  await expect(editBouquet).toBeHidden();
  const updatedBouquet = cards.getByRole("listitem").filter({ hasText: "Bouquet de recette modifié" });
  await expect(updatedBouquet).toContainText("3 × Rose rouge");
  await expect(updatedBouquet).toContainText("50,000 TND");
  await expect(updatedBouquet.getByText("65,000 TND", { exact: true })).toHaveCount(0);
  expect(bouquetEdits).toHaveLength(1);
  expect(bouquetEdits[0]).toMatchObject({ name: "Bouquet de recette modifié", compareAtPrice: null, colorIds: [roseColor.id] });
  expect(bouquetEdits[0]).not.toHaveProperty("compositions");

  await page.setViewportSize({ width: 1280, height: 860 });
  await page.goto(origin + "/categories");
  const categories = page.getByRole("list", { name: "Catégories du catalogue" });
  const newCategory = page.getByRole("button", { name: "Nouvelle catégorie", exact: true });
  await expect(categories.getByRole("listitem")).toHaveCount(6);
  await expect(categories).toContainText("Anniversaire");
  await capture(page, "categories-grille-bureau.png");
  await page.getByRole("button", { name: "Liste", exact: true }).click();
  await expect(page.getByRole("button", { name: "Liste", exact: true })).toHaveAttribute("aria-pressed", "true");
  const categoryTable = page.getByRole("table", { name: "Catégories du catalogue" });
  await expect(categoryTable.getByRole("row")).toHaveCount(7);
  await expect(categoryTable.getByRole("columnheader", { name: "Bouquets" })).toBeVisible();
  await capture(page, "categories-bureau.png");

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(categories).toBeVisible();
  await expect.poll(() => newCategory.evaluate(button => {
    const { bottom } = button.getBoundingClientRect();
    return bottom > window.innerHeight - 24 && bottom <= window.innerHeight;
  })).toBe(true);
  await capture(page, "categories-mobile.png");
  await categories.getByRole("button", { name: "Désactiver Anniversaire" }).click();
  const categoryRefusal = page.getByRole("alertdialog", { name: "Désactivation impossible" });
  await expect(categoryRefusal).toContainText("2 bouquets");
  expect(categoryDeletes).toBe(0);
  await categoryRefusal.getByRole("button", { name: "Voir les bouquets" }).click();
  const linkedBouquets = page.getByRole("dialog", { name: "Bouquets · Anniversaire" });
  await expect(linkedBouquets).toContainText("75,000 TND");
  await capture(page, "categorie-bouquets-mobile.png");

  await page.setViewportSize({ width: 1280, height: 860 });
  await page.goto(origin + "/colors");
  const colorsTable = page.getByRole("table", { name: "Couleurs du catalogue" });
  await expect(colorsTable.getByRole("row")).toHaveCount(7);
  const orange = colorsTable.getByRole("row").filter({ hasText: "Orange" });
  await expect(orange).toContainText("Inactif");
  const colorSearch = page.getByRole("textbox", { name: "Rechercher une couleur" });
  await colorSearch.fill("#E9A9B8");
  await expect(colorsTable.getByRole("row")).toHaveCount(2);
  await colorSearch.clear();
  await expect(colorsTable.getByRole("row")).toHaveCount(7);
  await capture(page, "couleurs-bureau.png");
  await page.setViewportSize({ width: 320, height: 680 });
  const newColor = page.getByRole("button", { name: "Nouvelle couleur", exact: true });
  await expectWithinViewport(newColor);
  await expect.poll(() => newColor.evaluate(button => {
    const { bottom } = button.getBoundingClientRect();
    return bottom > window.innerHeight - 24 && bottom <= window.innerHeight &&
      document.documentElement.scrollWidth === window.innerWidth;
  })).toBe(true);
  await page.setViewportSize({ width: 390, height: 844 });
  const colorsList = page.getByRole("list", { name: "Couleurs du catalogue" });
  await expect(colorsList).toContainText("#E9A9B8");
  await capture(page, "couleurs-mobile.png");
  await colorsList.getByRole("button", { name: "Désactiver Rose" }).click();
  // La couleur est portée : le refus est annoncé avant tout envoi
  const colorRefusal = page.getByRole("alertdialog", { name: "Désactivation impossible pour l’instant" });
  await expect(colorRefusal).toContainText("2 bouquets portent cette couleur");
  await expect(colorRefusal.getByRole("button", { name: "Désactiver", exact: true })).toHaveCount(0);
  await expect(colorRefusal.getByRole("link", { name: "Voir les bouquets" })).toHaveAttribute("href", `/bouquets?color=${roseColor.id}`);
  expect(colorDeletes).toBe(0);
  await capture(page, "couleur-refus-mobile.png");
  await colorRefusal.getByRole("button", { name: "Compris" }).click();

  await page.getByRole("button", { name: "Nouvelle couleur" }).click();
  const colorDrawer = page.getByRole("dialog", { name: "Nouvelle couleur" });
  await colorDrawer.getByLabel("Nom", { exact: true }).fill("Mauve");
  await colorDrawer.getByLabel("Code couleur", { exact: true }).fill("#8C6D8F");
  await colorDrawer.getByLabel("Couleur active", { exact: true }).uncheck();
  await capture(page, "couleur-tiroir-mobile.png");
  await colorDrawer.getByRole("button", { name: "Créer la couleur" }).click();
  await expect(colorDrawer).toBeHidden();
  await expect(colorsList.getByRole("listitem").filter({ hasText: "Mauve" })).toContainText("Inactif");
  expect(colorWrites).toEqual([{ name: "Mauve", hex: "#8C6D8F", isActive: false }]);

  const authPage = await openPage({ viewport: { width: 390, height: 844 } });
  await authPage.route("**/fixture-api/**", route => {
    const pathname = new URL(route.request().url()).pathname;
    if (pathname.endsWith("/admin/notifications/count")) return route.fulfill({ json: 0 });
    if (!pathname.endsWith("/auth/change-password")) {
      return route.fulfill({ json: pathname.endsWith("/dashboard/stats") ? stats : [] });
    }
    const body = route.request().postDataJSON();
    passwordWrites++;
    expect(route.request().headers().authorization).toBeUndefined();
    if (body.currentPassword !== "Temporary-123!") {
      return route.fulfill({ status: 400, json: { message: "Mot de passe actuel incorrect" } });
    }
    expect(body.newPassword).toBe("Updated-password-123!");
    firstPasswordChanged = true;
    return route.fulfill({ json: { message: "Mot de passe mis à jour" } });
  });
  const authPageAuth = fakeAuth();
  await authPage.route("**/fixture-api/auth/**", authPageAuth);
  await authPage.goto(origin + "/orders");
  await authPage.waitForURL("**/login");
  const brand = authPage.getByRole("img", { name: "Boura by Cha", exact: true });
  const authHeading = authPage.getByRole("heading", { level: 1 });
  const login = authPage.getByRole("button", { name: "Se connecter" });
  await authPage.setViewportSize({ width: 1280, height: 800 });
  await expect.poll(async () => {
    const logo = await brand.boundingBox();
    const form = await authHeading.boundingBox();
    return logo && form && logo.y + logo.height < form.y && form.x > 620;
  }).toBe(true);
  await capture(authPage, "connexion-bureau.png");
  await authPage.setViewportSize({ width: 320, height: 680 });
  await expectWithinViewport(login);
  await expect.poll(async () => {
    const logo = await brand.boundingBox();
    const form = await authHeading.boundingBox();
    return logo && form && logo.y + logo.height < form.y;
  }).toBe(true);
  await authPage.setViewportSize({ width: 390, height: 844 });
  await login.click();
  await expect(authPage.getByText("Le mot de passe est requis")).toBeVisible();
  const email = authPage.getByLabel("E-mail", { exact: true });
  const password = authPage.getByLabel("Mot de passe", { exact: true });
  await email.fill(firstEmail);
  await password.fill("wrong-password");
  await authPage.getByRole("button", { name: "Afficher · Mot de passe", exact: true }).click();
  await expect(password).toHaveAttribute("type", "text");
  await authPage.getByRole("button", { name: "Masquer · Mot de passe", exact: true }).click();
  await login.click();
  await expect(authPage.getByRole("main").getByRole("alert")).toContainText("E-mail ou mot de passe incorrect");
  await password.fill("rate-limited");
  await login.click();
  const loginAlert = authPage.getByRole("main").getByRole("alert");
  await expect(loginAlert).toContainText("Trop de tentatives.");
  await expect.poll(async () => {
    const alert = await loginAlert.boundingBox();
    const input = await email.boundingBox();
    return alert && input && alert.y + alert.height < input.y;
  }).toBe(true);
  await expect(login).toBeEnabled();
  await capture(authPage, "connexion-mobile.png");
  await password.fill("Temporary-123!");
  await login.click();
  await authPage.waitForURL("**/change-password");
  await authPage.goto(origin + "/dashboard");
  await authPage.waitForURL("**/change-password");
  const current = authPage.getByLabel("Mot de passe actuel", { exact: true });
  const nextPassword = authPage.getByLabel("Nouveau mot de passe", { exact: true });
  const passwordConfirmation = authPage.getByLabel("Confirmer le nouveau mot de passe", { exact: true });
  const save = authPage.getByRole("button", { name: "Enregistrer et continuer" });
  await current.fill("incorrect");
  await nextPassword.fill("Updated-password-123!");
  await passwordConfirmation.fill("mismatch");
  await save.click();
  await expect(authPage.getByText("Les deux mots de passe ne correspondent pas.")).toBeVisible();
  expect(passwordWrites).toBe(0);
  await expect(passwordConfirmation).toHaveAttribute("aria-invalid", "true");
  await capture(authPage, "mot-de-passe-mobile.png");
  await authPage.setViewportSize({ width: 1280, height: 800 });
  await expect(authPage.getByRole("navigation", { name: "Navigation du backoffice" })).toHaveCount(0);
  await expect.poll(async () => {
    const logo = await brand.boundingBox();
    const form = await authHeading.boundingBox();
    return logo && form && logo.y + logo.height < form.y && form.x > 620;
  }).toBe(true);
  await capture(authPage, "mot-de-passe-bureau.png");
  await authPage.setViewportSize({ width: 390, height: 844 });
  await passwordConfirmation.fill("Updated-password-123!");
  await save.click();
  await expect(authPage.getByRole("main").getByRole("alert")).toContainText("Ce n’est pas le mot de passe actuel");
  await expect(authPage).toHaveURL(/change-password$/);
  await current.fill("Temporary-123!");
  await save.click();
  await authPage.waitForURL("**/dashboard");
  expect(passwordWrites).toBe(2);
  await authPage.close();

  // L'accueil mène au tableau de bord ; la page introuvable garde son repère principal, connecté
  await page.goto(origin + "/");
  await page.waitForURL("**/dashboard");
  await page.goto(origin + "/page-inconnue");
  await expect(page.locator("main").getByRole("heading", { name: "Page introuvable" })).toBeVisible();
  await expect(page.locator("main")).toHaveCount(1);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(origin + "/dashboard");
  const bell = page.getByRole("button", { name: /^Notifications/ });
  await expect(bell).toHaveAccessibleName(/2 non lues/);
  expect(inboxLoads).toBe(0);
  await bell.click();
  const notificationPane = page.getByRole("dialog");
  await expect(notificationPane.getByRole("alert")).toContainText("Impossible de charger");
  inboxUnavailable = false;
  await notificationPane.getByRole("button", { name: "Réessayer" }).click();
  const inbox = notificationPane.getByRole("list", { name: "Notifications récentes" });
  await expect(inbox.getByRole("listitem")).toHaveCount(3);
  await capture(page, "notifications-mobile.png");
  const stockNotice = inbox.getByRole("button", { name: /^Stock faible/ });
  await page.mouse.move(0, 0);
  await expect(stockNotice).toHaveCSS("background-color", "rgb(247, 220, 227)");
  await expect(stockNotice.locator("time")).toHaveText(/10:30$/);
  await stockNotice.tap();
  await expect(notificationPane.getByRole("heading", { name: "Stock faible" })).toBeFocused();
  await expect.poll(() => notificationPane.evaluate(pane =>
    Math.abs(pane.getBoundingClientRect().bottom - window.innerHeight) <= 1
  )).toBe(true);
  await expect(notificationPane.getByRole("alert")).toContainText("Impossible de marquer");
  expect(notifications.find(item => item.id === "stock-notice").isRead).toBe(false);
  rejectMark = false;
  await notificationPane.getByRole("button", { name: "Réessayer" }).click();
  await expect(notificationPane.getByRole("button", { name: "Revenir aux notifications" })).toBeEnabled();
  await capture(page, "notification-stock-mobile.png");
  await notificationPane.getByRole("button", { name: "Revenir aux notifications" }).click();
  await expect(stockNotice).toBeFocused();
  await expect(stockNotice.getByText("Lu", { exact: true })).toBeVisible();
  await notificationPane.getByRole("button", { name: "Tout marquer comme lu" }).click();
  await expect(inbox.getByText("Non lu", { exact: true })).toHaveCount(0);
  await expect(inbox.getByRole("listitem")).toHaveCount(3);
  await page.keyboard.press("Escape");
  await expect(notificationPane).toBeHidden();
  await expect(bell).toHaveAccessibleName("Notifications");
  await expect(bell).toBeFocused();
  await page.setViewportSize({ width: 1440, height: 1000 });
  await bell.click();
  await expect(inbox.getByRole("listitem")).toHaveCount(3);
  await expect.poll(() => notificationPane.evaluate(pane => {
    const rect = pane.getBoundingClientRect();
    return rect.top > 0 && rect.right > window.innerWidth * 0.75 && rect.bottom < window.innerHeight;
  })).toBe(true);
  await capture(page, "notifications-bureau.png");
  await page.keyboard.press("Escape");
  await expect(notificationPane).toBeHidden();
  await page.setViewportSize({ width: 390, height: 844 });
  await bell.click();
  await stockNotice.click();
  await notificationPane.getByRole("link", { name: "Voir le produit" }).click();
  await expect(page).toHaveURL(/\/inventory\?search=Rose%20rouge$/);
  await expect(page.getByPlaceholder("Rechercher un produit…")).toHaveValue("Rose rouge");

  await menu.tap();
  await navigation.getByRole("link", { name: "Réglages" }).tap();
  const settingsError = page.getByRole("heading", { name: "Impossible de charger les réglages" });
  await expect(settingsError).toBeVisible({ timeout: 15_000 });
  failShopLoad = false;
  await page.getByRole("button", { name: "Réessayer", exact: true }).click();
  const shopAddress = page.locator("#shop-address");
  const calculationWindow = page.getByLabel("Popularité calculée sur les derniers (jours)");
  const shopEmail = page.getByLabel("E-mail", { exact: true });
  const saveSettings = page.getByRole("button", { name: "Enregistrer les réglages" });
  // Sections repliées, résumé visible : on ouvre celles du parcours
  await expect(shopAddress).toBeHidden();
  for (const title of [/^Commandes en ligne et délais Jour même avant 14 h · délai 3 h/, /^Boutique \+216/, /^Catalogue Nouveau : 30 jours/]) {
    await page.getByRole("button", { name: title }).click();
  }
  await expect(shopAddress).toHaveValue("Midoun");
  await expect(saveSettings).toBeDisabled();
  const saveVisibleVertically = () => saveSettings.evaluate(button => {
    const rect = button.getBoundingClientRect();
    return rect.top >= 0 && rect.bottom <= window.innerHeight;
  });
  await expect.poll(saveVisibleVertically).toBe(true);
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight / 2));
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  await expect.poll(saveVisibleVertically).toBe(true);
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  const lastSection = page.getByRole("button", { name: /^E-mails non envoyés/ });
  await expect.poll(async () => {
    const fieldBottom = await lastSection.evaluate(field => field.getBoundingClientRect().bottom);
    const barTop = await saveSettings.evaluate(button => button.parentElement.getBoundingClientRect().top);
    return fieldBottom <= barTop;
  }).toBe(true);
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth === window.innerWidth)).toBe(true);
  await calculationWindow.fill("0");
  await shopEmail.fill("incomplet");
  await expect(calculationWindow).toHaveAttribute("aria-invalid", "true");
  await expect(shopEmail).toHaveAttribute("aria-invalid", "true");
  await saveSettings.click();
  await expect(page.getByRole("alert").filter({ hasText: "Rien n’a été enregistré. Corrigez 2 champs." })).toBeVisible();
  await expect(shopEmail).toBeFocused();
  expect(shopWrites).toHaveLength(0);
  await calculationWindow.fill("90");
  await shopEmail.fill("contact@example.test");

  await page.getByRole("button", { name: "Rétablir · Commandes pour le jour même : jusqu’à (heure)" }).click();
  await expect(page.getByLabel("Commandes pour le jour même : jusqu’à (heure)", { exact: true })).toHaveValue("12");
  expect(settingsWrites).toHaveLength(0);
  await shopAddress.fill("Midoun Center, Midoun");
  await saveSettings.click();
  await expect(page.getByRole("alert").filter({ hasText: "Enregistrement partiel" })).toBeVisible();
  await expect(shopAddress).toHaveValue("Midoun Center, Midoun");
  expect(settingsWrites).toEqual([{ sameDayCutoffHour: null }]);
  failShopSave = false;
  await saveSettings.click();
  await expect(page.getByText("Réglages enregistrés.", { exact: true })).toBeVisible();
  expect(settingsWrites).toHaveLength(1);
  expect(shopWrites).toEqual([
    { address: "Midoun Center, Midoun" },
    { address: "Midoun Center, Midoun" },
  ]);
  await capture(page, "reglages-mobile.png", true);
  await page.setViewportSize({ width: 834, height: 1112 });
  await capture(page, "reglages-tablette.png", true);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.getByRole("navigation", { name: "Sections des réglages" }).getByRole("button", { name: "Catalogue" }).click();
  const settingsHeading = page.getByRole("heading", { name: "Réglages", exact: true });
  await expect.poll(async () => {
    const title = await settingsHeading.boundingBox();
    const button = await saveSettings.boundingBox();
    return button.y < title.y + title.height && title.y < button.y + button.height && button.x > title.x;
  }).toBe(true);
  const catalogueFields = await Promise.all([
    page.getByLabel("Badge « Nouveau » affiché pendant (jours)").boundingBox(),
    page.getByLabel("Tri par popularité à partir de (commandes)").boundingBox(),
    calculationWindow.boundingBox(),
  ]);
  expect(catalogueFields[0].x).toBeLessThan(catalogueFields[1].x);
  expect(catalogueFields[1].x).toBeLessThan(catalogueFields[2].x);
  await capture(page, "reglages-bureau.png", true);
  await calculationWindow.fill("60");
  const goToDashboard = page.getByRole("link", { name: "Tableau de bord", exact: true });
  await goToDashboard.click();
  const leaveSettings = page.getByRole("alertdialog", { name: "Quitter sans enregistrer ?" });
  await expect(leaveSettings).toBeVisible();
  await leaveSettings.getByRole("button", { name: "Garder" }).click();
  await expect(calculationWindow).toHaveValue("60");
  await goToDashboard.click();
  await leaveSettings.getByRole("button", { name: "Quitter" }).click();
  await page.waitForURL("**/dashboard");

  {
  // Fleuriste : l'atelier, et rien d'autre
  const florist = await openPage({ viewport: { width: 834, height: 1112 } });
  const otherAdminRequests = [];
  const workshopMoves = [];
  let shortage = true;
  let serverDown = false;
  const card = {
    id: "w14", orderNumber: "BOU-20261224-000014", status: "CONFIRMED", date: "2030-01-15", slotStart: "14:00", slotEnd: "18:00",
    deliveryType: "MAGASIN", recipientName: "Ines", cardMessage: "Joyeux anniversaire, ma chère Ines !", signature: "Salma",
    workshopNote: "Sans ruban rose",
    lines: [{ name: "Bouquet Lina", quantity: 2, composition: [{ name: "Pivoine", quantity: 6 }] }],
  };
  await florist.route("**/fixture-api/**", route => {
    const { pathname } = new URL(route.request().url());
    if (pathname.endsWith("/admin/workshop/days")) return route.fulfill({ json: [] });
    if (pathname.endsWith("/admin/workshop")) {
      if (serverDown) return route.fulfill({ status: 500, json: { message: "Erreur interne" } });
      return route.fulfill({ json: {
        date: "2030-01-15", shop: "MIDOUN", orders: [card, { ...card, id: "w15", orderNumber: "BOU-20261224-000015", status: "CANCELLED" }],
        stems: [{ productId: "p", name: "Pivoine", needed: 12, inStock: 8, missing: 4 }],
      } });
    }
    if (pathname.endsWith("/admin/workshop/orders/w14/status")) {
      const move = route.request().postDataJSON();
      workshopMoves.push(move);
      if (shortage) {
        shortage = false;
        return route.fulfill({ status: 400, json: { message: "Stock insuffisant : Pivoine (il en manque 4)" } });
      }
      card.status = move.status;
      return route.fulfill({ json: card });
    }
    otherAdminRequests.push(pathname);
    return route.fulfill({ status: 403, json: { message: "Accès refusé" } });
  });
  const floristAuth = fakeAuth();
  await florist.route("**/fixture-api/auth/**", floristAuth);
  const signIn = async () => {
    await florist.getByLabel("E-mail", { exact: true }).fill(floristEmail);
    await florist.getByLabel("Mot de passe", { exact: true }).fill("Password-123!");
    await florist.getByRole("button", { name: "Se connecter" }).click();
    await florist.waitForURL("**/workshop");
  };
  await florist.goto(origin + "/login");
  await signIn();
  const todo = florist.getByRole("region", { name: "À préparer" });
  await expect(todo.getByRole("article", { name: "Commande 000014" })).toContainText("Par bouquet : 6 Pivoine");
  const cancellations = florist.getByRole("list", { name: "Commandes annulées" });
  await expect(cancellations.getByRole("article", { name: "Commande 000015" })).toContainText("Annulée : ne pas préparer");
  await expect(florist.getByText("il en manque 4")).toBeVisible();
  await capture(florist, "atelier-tablette.png", true);
  await florist.setViewportSize({ width: 390, height: 844 });
  await expect(florist.getByRole("group", { name: "Colonne" })).toBeVisible();
  await expect(cancellations).toBeVisible();
  expect(await florist.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  await capture(florist, "atelier-mobile.png", true);
  await florist.setViewportSize({ width: 834, height: 1112 });
  await todo.getByRole("button", { name: "Commencer" }).click();
  const refused = florist.getByRole("alertdialog", { name: "Le geste n’a pas été enregistré" });
  await expect(refused).toContainText("Stock insuffisant");
  await refused.getByRole("button", { name: "Fermer" }).click();
  await todo.getByRole("button", { name: "Commencer" }).click();
  const doing = florist.getByRole("region", { name: "En cours" });
  await expect(doing.getByRole("button", { name: /^Marquer prête la n°/ })).toBeVisible();
  await doing.getByRole("button", { name: "Remettre à préparer" }).click();
  await expect(todo.getByRole("button", { name: "Commencer" })).toBeVisible();
  expect(workshopMoves).toEqual([
    { from: "CONFIRMED", status: "PREPARING" },
    { from: "CONFIRMED", status: "PREPARING" },
    { from: "PREPARING", status: "CONFIRMED" },
  ]);
  // « Annuler » reprend le dernier geste
  const undo = florist.getByRole("button", { name: "Annuler", exact: true });
  // Un écran court : la barre reste sous les yeux, page remontée comprise
  await florist.setViewportSize({ width: 834, height: 500 });
  await todo.getByRole("button", { name: "Commencer" }).click();
  await doing.getByRole("button", { name: /^Marquer prête la n°/ }).click();
  await expect(florist.getByRole("status").filter({ hasText: "n° 000014 marquée « Prête »" })).toBeVisible();
  await florist.evaluate(() => window.scrollTo(0, 0));
  await expect(undo).toBeInViewport();
  await capture(florist, "atelier-annuler.png");
  await undo.click();
  await expect(doing.getByRole("button", { name: /^Marquer prête la n°/ })).toBeVisible();
  await expect(undo).toHaveCount(0);
  await doing.getByRole("button", { name: "Remettre à préparer" }).click();
  await expect(todo.getByRole("button", { name: "Commencer" })).toBeVisible();
  await florist.setViewportSize({ width: 834, height: 1112 });
  expect(workshopMoves.slice(3)).toEqual([
    { from: "CONFIRMED", status: "PREPARING" },
    { from: "PREPARING", status: "READY" },
    { from: "READY", status: "PREPARING" },
    { from: "PREPARING", status: "CONFIRMED" },
  ]);
  // Sans réseau : les commandes restent lisibles, sans aucun geste
  await florist.context().setOffline(true);
  await expect(florist.getByText(/^Données de \d/)).toBeVisible();
  await expect(florist.getByText("Les commandes datent de", { exact: false })).toBeVisible();
  await expect(todo.getByRole("button", { name: "Commencer" })).toBeDisabled();
  await capture(florist, "atelier-hors-ligne.png");
  await florist.context().setOffline(false);
  await expect(todo.getByRole("button", { name: "Commencer" })).toBeEnabled();
  // Une panne du serveur ne se fait pas passer pour une coupure, et se réessaie
  serverDown = true;
  await florist.context().setOffline(true);
  await florist.context().setOffline(false);
  const outage = florist.getByRole("alert").filter({ hasText: "L’atelier n’a pas pu être actualisé." });
  await expect(outage).toBeVisible();
  await expect(todo.getByRole("button", { name: "Commencer" })).toBeDisabled();
  await capture(florist, "atelier-panne.png");
  serverDown = false;
  await outage.getByRole("button", { name: "Réessayer" }).click();
  await expect(outage).toHaveCount(0);
  await expect(todo.getByRole("button", { name: "Commencer" })).toBeEnabled();
  // « J’ai vu » vaut aussi après rechargement
  await cancellations.getByRole("button", { name: "J’ai vu" }).click();
  await expect(cancellations).toHaveCount(0);
  await florist.reload();
  await expect(todo.getByRole("article", { name: "Commande 000014" })).toBeVisible();
  await expect(cancellations).toHaveCount(0);
  // La carte seule à l'impression, au format 8,5 × 5,5 cm
  await florist.evaluate(() => { window.print = () => { window.printed = (window.printed ?? 0) + 1; }; });
  await todo.getByRole("button", { name: "Imprimer la carte" }).click();
  await florist.emulateMedia({ media: "print" });
  await expect(florist.locator(".print-card")).toContainText("De la part de Salma");
  await expect(florist.getByRole("heading", { name: "Atelier" })).toBeHidden();
  await florist.emulateMedia({ media: "screen" });
  await expect(florist.locator(".print-card")).toBeHidden();
  expect(await florist.evaluate(() => window.printed)).toBe(1);

  // Les autres pages renvoient à l'atelier, sans rien demander à l'API
  for (const path of ["/settings", "/orders", "/team", "/dashboard"]) {
    await florist.goto(origin + path);
    await florist.waitForURL("**/workshop");
  }
  await florist.setViewportSize({ width: 1440, height: 1000 });
  await expect(florist.getByRole("navigation", { name: "Navigation du backoffice" }).getByRole("link")).toHaveCount(1);
  expect(otherAdminRequests).toEqual([]);

  // Sans réponse de l'API, le cookie reste : la déconnexion ne doit pas faire semblant
  floristAuth.unavailable = true;
  await florist.getByRole("button", { name: "Déconnexion" }).click();
  await expect(florist.getByText("Déconnexion impossible", { exact: false })).toBeVisible();
  await expect(florist).toHaveURL(/\/workshop$/);
  floristAuth.unavailable = false;
  await florist.getByRole("button", { name: "Déconnexion" }).click();
  await florist.waitForURL("**/login");
  await florist.goto(origin + "/workshop");
  await florist.waitForURL("**/login");

  // Une session fermée par le serveur ramène à la connexion au premier refus
  await signIn();
  await expect(florist.getByRole("article", { name: "Commande 000014" })).toBeVisible();
  floristAuth.expire();
  await florist.route("**/fixture-api/admin/**", route => route.fulfill({ status: 401, json: { message: "Session expirée" } }));
  await florist.getByLabel("Choisir une date").fill("2030-01-16");
  await florist.waitForURL("**/login");
  await florist.close();

  // Écran laissé ouvert : le retard apparaît à l'heure dite, et le jour change à minuit
  const wall = await openPage({ viewport: { width: 834, height: 1112 } });
  await wall.clock.install({ time: new Date("2030-01-15T12:59:00Z") }); // 13 h 59 à Tunis
  const requestedDays = [];
  await wall.route("**/fixture-api/**", route => {
    const { pathname, searchParams } = new URL(route.request().url());
    if (pathname.endsWith("/admin/workshop/days")) return route.fulfill({ json: [] });
    const date = searchParams.get("date");
    requestedDays.push(date);
    return route.fulfill({ json: { date, shop: "MIDOUN", stems: [], orders: [{ ...card, status: "CONFIRMED" }] } });
  });
  await wall.route("**/fixture-api/auth/**", fakeAuth());
  await wall.goto(origin + "/login");
  await wall.getByLabel("E-mail", { exact: true }).fill(floristEmail);
  await wall.getByLabel("Mot de passe", { exact: true }).fill("Password-123!");
  await wall.getByRole("button", { name: "Se connecter" }).click();
  await wall.waitForURL("**/workshop");
  await expect(wall.getByRole("article", { name: "Commande 000014" })).toBeVisible();
  await expect(wall.getByRole("article").getByText("En retard")).toHaveCount(0);
  await wall.clock.fastForward("02:00");
  await expect(wall.getByRole("article").getByText("En retard")).toBeVisible();
  await wall.clock.fastForward("10:00:00"); // 00 h 01 à Tunis, le 16
  await expect(wall.getByLabel("Choisir une date")).toHaveValue("2030-01-16");
  await expect.poll(() => requestedDays.at(-1)).toBe("2030-01-16");
  await wall.close();

  // Équipe : créer le compte d'une fleuriste, avec sa boutique et sa fin d'accès
  const manager = await openPage({ viewport: { width: 390, height: 844 } });
  const accounts = [{ id: "test", email: "gerant@example.test", name: "Sana", role: "ADMIN", shop: "MIDOUN", isActive: true, mustChangePassword: false, createdAt: "2026-12-01T09:00:00Z" }];
  accounts.push({ ...accounts[0], id: "ended", email: "yassine@example.test", name: "Yassine", role: "FLEURISTE", accessEndsOn: "2020-12-15" });
  const created = [];
  const restored = [];
  await manager.route("**/fixture-api/**", route => {
    const { pathname } = new URL(route.request().url());
    if (pathname.endsWith("/admin/users/ended")) {
      const dto = route.request().postDataJSON();
      restored.push(dto);
      const account = accounts.find(entry => entry.id === "ended");
      Object.assign(account, dto);
      return route.fulfill({ json: account });
    }
    if (!pathname.endsWith("/admin/users")) return route.fulfill({ json: [] });
    if (route.request().method() === "POST") {
      const dto = route.request().postDataJSON();
      created.push(dto);
      accounts.push({ ...accounts[0], ...dto, id: "nour" });
    }
    return route.fulfill({ json: route.request().method() === "POST" ? accounts.at(-1) : accounts });
  });
  await manager.route("**/fixture-api/auth/**", fakeAuth());
  await manager.goto(origin + "/login");
  await manager.getByLabel("E-mail", { exact: true }).fill("gerant@example.test");
  await manager.getByLabel("Mot de passe", { exact: true }).fill("Password-123!");
  await manager.getByRole("button", { name: "Se connecter" }).click();
  await manager.waitForURL("**/dashboard");
  await manager.goto(origin + "/team");
  await manager.getByRole("button", { name: "Créer un compte" }).click();
  const account = manager.getByRole("dialog", { name: "Nouveau compte" });
  await account.getByLabel("Nom").fill("Nour Haddad");
  await account.getByLabel("E-mail de connexion").fill("nour@example.test");
  await account.getByRole("combobox", { name: "Atelier", exact: true }).click();
  await manager.getByRole("option", { name: "Houmt Souk" }).click();
  await account.getByLabel("Accès jusqu’au").fill("2030-01-31");
  await expect(account.getByRole("button", { name: "Copier" })).toBeDisabled();
  await account.getByRole("button", { name: "Proposer" }).click();
  await expect(account.getByRole("button", { name: "Copier" })).toBeEnabled();
  await expect(account.getByLabel("Mot de passe provisoire")).toHaveValue(/^.{14}$/);
  await capture(manager, "equipe-creation-mobile.png");
  await account.getByRole("button", { name: "Créer le compte" }).click();
  await expect(account).toBeHidden();
  expect(created).toEqual([expect.objectContaining({
    name: "Nour Haddad", role: "FLEURISTE", shop: "HOUMT_SOUK", accessEndsOn: "2030-01-31", isActive: true,
  })]);
  await expect(manager.getByRole("list", { name: "Comptes" })).toContainText("Jusqu’au 31 janv. 2030");
  await expect(manager.getByRole("list", { name: "Comptes" })).toContainText("Accès terminé");
  await capture(manager, "equipe-mobile.png", true);
  // Sur ordinateur, les mêmes comptes en tableau
  await manager.setViewportSize({ width: 1280, height: 800 });
  await expect(manager.getByRole("table", { name: "Comptes" }).getByRole("row")).toHaveCount(accounts.length + 1);
  await capture(manager, "equipe-bureau.png", true);
  await manager.setViewportSize({ width: 390, height: 844 });
  // Rétablir un accès terminé ne doit pas renvoyer l'ancienne date de fin
  await manager.getByRole("button", { name: "Ouvrir le compte de Yassine" }).click();
  const ended = manager.getByRole("dialog", { name: "Yassine" });
  await expect(ended.getByLabel("Nouvelle date de fin")).toHaveValue("");
  await ended.getByRole("button", { name: "Rétablir l’accès" }).click();
  await expect(ended).toBeHidden();
  expect(restored).toEqual([expect.objectContaining({ isActive: true, accessEndsOn: null })]);
  await manager.close();
  }

  // ── C12 : créneaux, zones, réservation et réglages ──
  {
    const admin = await openPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
    const writes = [];
    let closed = false;
    // Pannes et lenteurs commandées par les contrôles de revue
    const faults = { calendarDelay: 0, refuseDay: false, onlyEvening: false, failJobs: false };
    let refusals = 0;
    const pause = delay => new Promise(resolve => setTimeout(resolve, delay));
    const week = [
      { id: "am", shop: "MIDOUN", weekday: 1, startTime: "09:00", endTime: "12:00", capacity: 5, allowsDelivery: true, allowsPickup: true, isActive: true },
    ];
    const capacities = { am: 5, noon: 5, pm: 2 };
    const zones = [
      { id: "midoun", name: "Midoun", price: 7, isActive: true, shop: "MIDOUN" },
      { id: "ajim", name: "Ajim", price: 12, isActive: true, shop: "MIDOUN" },
    ];
    const dayOrders = [
      { shop: "MIDOUN", id: "o1", orderNumber: "BOU-C12-0001", customerName: "Amal Démo", customerPhone: "+21620000001", startTime: "09:00" },
      { shop: "MIDOUN", id: "o2", orderNumber: "BOU-C12-0002", customerName: "Sonia Démo", customerPhone: "+21620000002", startTime: null },
    ];
    let jobs = [{ id: "job", type: "EMAIL", reference: "Confirmation · n° C12", lastError: "Adresse refusée par le serveur", createdAt: "2026-12-09T10:00:00Z", failedAt: "2026-12-09T11:00:00Z" }];
    let payment = { beneficiary: "", rib: "", mandate: false };
    await admin.route("**/fixture-api/**", async route => {
      const { pathname, searchParams } = new URL(route.request().url());
      const method = route.request().method();
      const path = pathname.slice(pathname.indexOf("/fixture-api") + "/fixture-api".length);
      const body = method === "GET" || method === "DELETE" ? undefined : route.request().postDataJSON();
      if (method !== "GET") writes.push({ method, path, body });
      if (path === "/admin/slots/calendar") {
        const slot = (slotId, startTime, endTime, taken) => ({
          slotId, shop: "MIDOUN", startTime, endTime, taken, capacity: capacities[slotId],
          allowsDelivery: true, allowsPickup: true, exception: capacities[slotId] !== (slotId === "pm" ? 2 : 5), note: slotId === "am" ? "Mariage" : null,
        });
        const slots = closed ? [] : [
          slot("am", "09:00", "12:00", 2), slot("noon", "14:00", "18:00", 5), slot("pm", "18:00", "21:00", 3),
        ].filter(({ slotId }) => !faults.onlyEvening || slotId === "pm");
        const json = [{ date: searchParams.get("from"), closed, slots }];
        if (faults.calendarDelay) await pause(faults.calendarDelay);
        return route.fulfill({ json }).catch(() => {});
      }
      if (/^\/admin\/slots\/closures\/[\d-]+\/orders$/.test(path)) return route.fulfill({ json: dayOrders });
      if (path === "/admin/slots/closures") {
        closed = true;
        return route.fulfill({ status: 201, json: { date: body.date, orders: dayOrders } });
      }
      if (/^\/admin\/slots\/closures\/[\d-]+$/.test(path)) {
        closed = false;
        return route.fulfill({ status: 204 });
      }
      const override = path.match(/^\/admin\/slots\/(\w+)\/days\//);
      if (override) {
        if (faults.refuseDay) {
          await pause(600);
          return route.fulfill({ status: 400, json: { message: `Refus de test ${++refusals}` } });
        }
        capacities[override[1]] = body.capacity ?? (override[1] === "pm" ? 2 : 5);
        return route.fulfill({ json: {} });
      }
      if (path === "/admin/slots") return route.fulfill({ json: week });
      if (path === "/admin/slots/am") {
        Object.assign(week[0], body);
        return route.fulfill({ json: week[0] });
      }
      if (path === "/admin/delivery-zones" || (path === "/delivery-zones" && method === "GET")) return route.fulfill({ json: zones });
      if (path === "/delivery-zones") return route.fulfill({ status: 409, json: { message: "Une zone avec le nom \"Midoun\" existe déjà" } });
      if (path === "/delivery-zones/ajim") {
        Object.assign(zones[1], body);
        return route.fulfill({ json: zones[1] });
      }
      if (path === "/admin/orders") return route.fulfill({ json: { data: [], total: 0, page: 1, limit: 10 } });
      if (path === "/admin/shop-info") return route.fulfill({ json: { ...shopInfo, houmtSoukActive: "false" } });
      if (path === "/admin/settings") return route.fulfill({ json: adminSettings });
      if (path === "/admin/payment-details") {
        if (body) payment = { ...payment, ...body };
        return route.fulfill({ json: payment });
      }
      if (path === "/admin/jobs/job/retry") {
        jobs = [];
        return route.fulfill({ status: 201, json: {} });
      }
      if (path === "/admin/jobs/failed") {
        return faults.failJobs ? route.fulfill({ status: 500, json: { message: "Panne" } }) : route.fulfill({ json: jobs });
      }
      if (path === "/admin/notifications/count") return route.fulfill({ json: 0 });
      return route.fulfill({ json: [] });
    });
    const adminAuth = fakeAuth();
    await admin.route("**/fixture-api/auth/**", adminAuth);
    await admin.goto(origin + "/login");
    await admin.getByLabel("E-mail", { exact: true }).fill("admin@example.test");
    await admin.getByLabel("Mot de passe", { exact: true }).fill("Password-123!");
    await admin.getByRole("button", { name: "Se connecter" }).click();
    await admin.waitForURL("**/dashboard");
    const noSideways = () => expect.poll(() => admin.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    const written = () => writes.filter(({ path }) => !path.startsWith("/auth"));

    // A4 · un jour : jauges, un appui enregistre, la liste avant de fermer
    await admin.goto(origin + "/slots");
    const morning = admin.getByRole("listitem", { name: "9 h – 12 h" });
    await expect(morning).toContainText("2 pris sur 5");
    await expect(morning.getByRole("meter", { name: "Places prises" })).toHaveAttribute("aria-valuenow", "2");
    await expect(admin.getByRole("listitem", { name: "14 h – 18 h" })).toContainText("Complet");
    await expect(admin.getByRole("listitem", { name: "18 h – 21 h" })).toContainText("Dépassé");
    const more = morning.getByRole("button", { name: "Plus de places, 9 h – 12 h" });
    await more.focus();
    await admin.keyboard.press("Enter");
    await expect(morning).toContainText("2 pris sur 6");
    await expect(more).toBeFocused();
    // La note du jour ne se perd pas en changeant la capacité
    expect(written().at(-1)).toMatchObject({ method: "PUT", body: { capacity: 6, note: "Mariage" } });
    await noSideways();
    await capture(admin, "c12-creneaux-jour.png", true);
    // Un refus s’affiche sans attendre la relecture, même si elle traîne
    faults.refuseDay = true;
    faults.calendarDelay = 8_000;
    await more.click();
    await expect(admin.getByText("Refus de test 1")).toBeVisible({ timeout: 3_000 });
    // Et il s’affiche encore si l’on a changé de jour avant la réponse
    faults.calendarDelay = 0;
    await admin.reload();
    await more.click();
    await admin.getByRole("button", { name: "Jour suivant" }).click();
    await expect(admin.getByText("Refus de test 2")).toBeVisible();
    faults.refuseDay = false;
    await admin.getByRole("button", { name: "Jour précédent" }).click();
    await expect(morning).toBeVisible();
    const count = written().length;
    await admin.getByRole("button", { name: /^Fermer le / }).click();
    const closing = admin.getByRole("dialog", { name: /^Fermer le / });
    await expect(closing).toContainText("2 commandes sont déjà prises ; elles ne sont pas annulées et personne n’est prévenu.");
    await expect(closing.getByRole("list", { name: "Commandes du jour" })).toContainText("9 h · Amal Démo");
    expect(written()).toHaveLength(count);
    await closing.getByLabel("Raison (facultatif)").fill("Inventaire");
    await capture(admin, "c12-fermer-journee.png");
    await closing.getByRole("button", { name: "Fermer la journée" }).click();
    const closedDay = admin.getByRole("region", { name: "Journée fermée" });
    await expect(closedDay).toContainText("Journée fermée. 2 commandes à prévenir ou déplacer.");
    expect(written().at(-1)).toMatchObject({ method: "POST", path: "/admin/slots/closures", body: { shop: "MIDOUN", note: "Inventaire" } });
    await expect(closedDay.getByRole("link", { name: "Appeler · Amal Démo" })).toHaveAttribute("href", "tel:+21620000001");
    await expect(closedDay.getByRole("link", { name: "Déplacer · Amal Démo" })).toHaveAttribute("href", "/orders/o1");
    await closedDay.getByRole("button", { name: "Rouvrir la journée" }).click();
    await expect(morning).toBeVisible();

    // A4 · semaine type
    await admin.getByRole("button", { name: /^Semaine type/ }).click();
    await admin.getByRole("button", { name: "Lun", exact: true }).click();
    await expect(admin.getByRole("heading", { name: "Tous les lundis à Midoun" })).toBeVisible();
    const card = admin.getByRole("form", { name: "Créneau 9 h – 12 h" });
    await expect(card.getByRole("button", { name: "Enregistrer pour tous les lundis" })).toHaveCount(0);
    await card.getByRole("checkbox", { name: "Ouvert" }).click();
    await card.getByRole("button", { name: "Enregistrer pour tous les lundis" }).click();
    await expect(card.getByRole("button", { name: "Enregistrer pour tous les lundis" })).toHaveCount(0);
    expect(written().at(-1)).toEqual({ method: "PATCH", path: "/admin/slots/am", body: { isActive: false } });
    await admin.getByRole("button", { name: "Ajouter un créneau" }).click();
    const added = admin.getByRole("form", { name: "Nouveau créneau · lundi" });
    await added.getByLabel("Fin").fill("17:00");
    await expect(added.getByRole("alert")).toHaveText("La fin doit suivre le début");
    await noSideways();
    await capture(admin, "c12-semaine-type.png", true);
    // Changer de jour ou de vue ne perd pas une saisie
    await card.getByRole("button", { name: "Plus de places, 9 h – 12 h" }).click();
    const unsaved = admin.getByRole("status").filter({ hasText: "Non enregistré : tous les lundis à Midoun." });
    await admin.getByRole("button", { name: "Mar", exact: true }).click();
    await expect(unsaved).toBeVisible();
    await admin.getByRole("button", { name: /^Un jour/ }).click();
    await admin.getByRole("button", { name: /^Semaine type/ }).click();
    await admin.getByRole("button", { name: "Lun", exact: true }).click();
    await card.getByRole("button", { name: "Enregistrer pour tous les lundis" }).click();
    await expect(card.getByRole("button", { name: "Enregistrer pour tous les lundis" })).toHaveCount(0);
    await expect(unsaved).toHaveCount(0);
    expect(written().at(-1)).toEqual({ method: "PATCH", path: "/admin/slots/am", body: { capacity: 6 } });

    // A5 · zones : lecture, volet, désactivation confirmée
    await admin.goto(origin + "/zones");
    await expect(admin.getByRole("row").filter({ hasText: "Ajim" })).toContainText("12,000 TND");
    await noSideways();
    await capture(admin, "c12-zones.png", true);
    await admin.getByRole("button", { name: "Ajouter une zone" }).click();
    const creation = admin.getByRole("dialog", { name: "Nouvelle zone" });
    await creation.getByRole("button", { name: "Ajouter la zone" }).click();
    await expect(creation.getByRole("alert").filter({ hasText: "Indiquez les frais, 0 si gratuit" })).toBeVisible();
    await creation.getByLabel("Nom").fill("midoun");
    await creation.getByLabel("Frais (TND)").fill("7,500");
    await creation.getByRole("button", { name: "Ajouter la zone" }).click();
    await expect(creation.getByRole("alert")).toHaveText("Une zone porte déjà ce nom");
    await admin.keyboard.press("Escape");
    await expect(creation).toBeHidden();
    await admin.getByRole("button", { name: "Modifier · Ajim" }).click();
    const edition = admin.getByRole("dialog", { name: "Modifier la zone" });
    await edition.getByRole("switch", { name: "Proposée sur le site" }).click();
    const beforeZone = written().length;
    await edition.getByRole("button", { name: "Enregistrer" }).click();
    const confirmation = admin.getByRole("alertdialog", { name: "Désactiver Ajim ?" });
    await expect(confirmation).toContainText("Les commandes déjà prises ne changent pas.");
    expect(written()).toHaveLength(beforeZone);
    await confirmation.getByRole("button", { name: "Désactiver" }).click();
    await expect(admin.getByRole("row").filter({ hasText: "Ajim" })).toContainText("Désactivée");
    expect(written().at(-1)).toMatchObject({ path: "/delivery-zones/ajim", body: { isActive: false, price: 12 } });

    // A6 · le dépassement n’est proposé que sur un créneau complet
    await admin.goto(origin + "/orders");
    await admin.getByRole("group", { name: "Créer une commande" }).getByRole("button", { name: "Réservation" }).click();
    const reservationSheet = admin.getByRole("dialog", { name: "Nouvelle réservation" });
    await reservationSheet.getByLabel("Nom complet").fill("Amal Démo");
    await reservationSheet.getByRole("textbox", { name: "Téléphone", exact: true }).fill("+21620000001");
    await reservationSheet.getByRole("button", { name: "Continuer" }).click();
    await reservationSheet.getByRole("group", { name: "Mode de remise" }).getByText("Retrait en boutique", { exact: true }).click();
    // Tant que le jour n’est pas lu, on n’avance pas
    faults.calendarDelay = 1_500;
    await reservationSheet.getByRole("group", { name: "Date", exact: true }).locator("label").nth(1).click();
    await expect(reservationSheet.getByRole("button", { name: "Continuer" })).toBeDisabled({ timeout: 1_000 });
    await expect(reservationSheet.getByRole("button", { name: "Continuer" })).toBeEnabled();
    faults.calendarDelay = 0;
    const slotCards = reservationSheet.getByRole("group", { name: "Créneau" });
    const overbook = reservationSheet.getByRole("checkbox", { name: "Dépasser la capacité (gérant)" });
    await slotCards.getByText("9 h – 12 h", { exact: true }).click();
    await expect(overbook).toHaveCount(0);
    await slotCards.getByText("14 h – 18 h", { exact: true }).click();
    await expect(reservationSheet.getByText("Ce créneau est complet.")).toBeVisible();
    const next = reservationSheet.getByRole("button", { name: "Continuer" });
    await expect(next).toBeDisabled();
    await capture(admin, "c12-creneau-complet.png");
    await overbook.check();
    await expect(next).toBeEnabled();
    // Coché pour un jour, il ne vaut pas pour un autre
    await reservationSheet.getByRole("group", { name: "Date", exact: true }).locator("label").nth(0).click();
    await expect(overbook).not.toBeChecked();
    await expect(next).toBeDisabled();
    closed = true;
    await reservationSheet.getByRole("group", { name: "Date", exact: true }).locator("label").nth(2).click();
    await expect(reservationSheet.getByText("Journée fermée. Choisissez une autre date.")).toBeVisible();
    await expect(next).toBeDisabled();
    closed = false;
    // Un créneau retiré par le changement de jour se signale
    await reservationSheet.getByRole("group", { name: "Date", exact: true }).locator("label").nth(0).click();
    await slotCards.getByText("9 h – 12 h", { exact: true }).click();
    faults.onlyEvening = true;
    await reservationSheet.getByRole("group", { name: "Date", exact: true }).locator("label").nth(1).click();
    await expect(reservationSheet.getByText("Le créneau choisi n’est pas proposé", { exact: false })).toBeVisible();
    faults.onlyEvening = false;

    // Une liste illisible ne s’annonce pas « sans échec »
    faults.failJobs = true;
    await admin.goto(origin + "/settings");
    await expect(admin.getByRole("button", { name: /^E-mails non envoyés Liste indisponible/ })).toBeVisible({ timeout: 20_000 });
    faults.failJobs = false;

    // A9 · e-mails en échec en tête, un seul bouton pour toute la page
    await admin.goto(origin + "/settings");
    await expect(admin.getByRole("alert").filter({ hasText: "1 e-mail non envoyé" })).toBeVisible();
    await admin.getByRole("button", { name: /^Paiement d’avance Sans bénéficiaire · sans RIB/ }).click();
    await admin.getByLabel("Bénéficiaire").fill("Boura Démo");
    // Changer le compte redemande le mot de passe
    await admin.getByLabel("Votre mot de passe").fill("Password-123!");
    await admin.getByRole("button", { name: /^Commandes en ligne et délais/ }).click();
    await admin.getByLabel("Délai minimum avant le créneau (heures)").fill("80");
    await expect(admin.getByRole("status").filter({ hasText: "2 modifications non enregistrées" })).toBeVisible();
    const save = admin.getByRole("button", { name: "Enregistrer les réglages" });
    const beforeSave = written().length;
    await save.click();
    await expect(admin.getByRole("alert").filter({ hasText: "Rien n’a été enregistré. Corrigez 1 champ." })).toBeVisible();
    await expect(admin.getByText("Entre 0 et 72", { exact: true })).toBeVisible();
    await expect(admin.getByLabel("Délai minimum avant le créneau (heures)")).toBeFocused();
    expect(written()).toHaveLength(beforeSave);
    await capture(admin, "c12-reglages-refus.png");
    await admin.getByLabel("Délai minimum avant le créneau (heures)").fill("4");
    await save.click();
    await expect(admin.getByText("Réglages enregistrés.", { exact: true })).toBeVisible();
    expect(written().slice(beforeSave).map(({ path, body }) => [path, body]).sort()).toEqual([
      ["/admin/payment-details", { beneficiary: "Boura Démo", currentPassword: "Password-123!" }],
      ["/admin/settings", { prepHours: 4 }],
    ]);
    await admin.getByRole("button", { name: "Voir les e-mails" }).click();
    await noSideways();
    await capture(admin, "c12-reglages.png", true);
    await admin.getByRole("button", { name: "Relancer · Confirmation · n° C12" }).click();
    await expect(admin.getByText("Tous les e-mails sont partis")).toBeVisible();
    // Sur ordinateur, le focus va au champ fautif de la section affichée
    await admin.setViewportSize({ width: 1440, height: 1000 });
    const sectionsNav = admin.getByRole("navigation", { name: "Sections des réglages" });
    await sectionsNav.getByRole("button", { name: "Boutique" }).click();
    const email = admin.getByLabel("E-mail", { exact: true });
    await email.fill("incomplet");
    await sectionsNav.getByRole("button", { name: "Catalogue" }).click();
    await admin.getByLabel("Popularité calculée sur les derniers (jours)").fill("0");
    await save.click();
    await expect(email).toBeFocused();
    await admin.close();
  }

  // ── C7 : tournées et caisse des livreurs ──
  {
    const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Tunis" }).format(new Date());
    const signIn = async (page, email, landing) => {
      await page.goto(origin + "/login");
      await page.getByLabel("E-mail", { exact: true }).fill(email);
      await page.getByLabel("Mot de passe", { exact: true }).fill("Password-123!");
      await page.getByRole("button", { name: "Se connecter" }).click();
      await page.waitForURL(landing);
    };

    // Le livreur sur son téléphone : une coupure ne perd ni la remise ni l'argent
    const courier = await openPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
    const stop = (id, number, extra) => ({
      id, orderNumber: `BR-7-${number}`, status: "ASSIGNED", date: today, slotStart: "09:00", slotEnd: "12:00",
      shop: "MIDOUN", cancelled: false, ready: true, blocked: null, name: "Sonia Jlassi", bouquets: 1, amountDue: 68,
      address: "12 rue des Oliviers", zone: "Midoun", landmark: "Portail bleu", phone: "+21622123456",
      deliveredTo: null, collected: 0, failureReason: null, closedAt: null, ...extra,
    });
    const closed = { address: null, zone: null, landmark: null, phone: null, amountDue: 0 };
    const stops = [
      stop("d1", "018"),
      stop("d2", "021", { name: "Amal Démo", amountDue: 0 }),
      stop("d3", "014", { ...closed, name: "Ines Démo", cancelled: true }),
    ];
    let cashHeld = 0;
    let offline = false;
    const sent = [];
    await courier.route("**/fixture-api/**", route => {
      const { pathname } = new URL(route.request().url());
      if (pathname.endsWith("/courier/tour")) return route.fulfill({ json: { date: today, cashHeld, stops } });
      if (pathname.endsWith("/shop-info")) return route.fulfill({ json: { phone: "+216 22 123 456", houmtSoukPhone: "" } });
      const action = /\/courier\/deliveries\/(\w+)\/(\w+)$/.exec(pathname);
      if (!action) return route.fulfill({ status: 403, json: { message: "Accès refusé" } });
      const [, id, kind] = action;
      const body = route.request().postDataJSON();
      sent.push({ id, kind, ...body });
      if (offline) return route.abort("internetdisconnected");
      if (id === "d2") {
        return route.fulfill({ status: 409, json: { message: "La commande a été annulée : ne la remettez pas. La boutique est prévenue." } });
      }
      const target = stops.find(entry => entry.id === id);
      if (kind === "depart") target.status = "OUT";
      if (kind === "deliver") {
        Object.assign(target, closed, { status: "DELIVERED", deliveredTo: body.deliveredTo, collected: body.collected, closedAt: body.at });
        cashHeld += body.collected;
      }
      return route.fulfill({ json: target });
    });
    await courier.route("**/fixture-api/auth/**", fakeAuth());
    await signIn(courier, courierEmail, "**/tour");
    const first = courier.getByRole("article", { name: "Arrêt 018" });
    await expect(first).toContainText("À encaisser en espèces");
    await expect(first.getByRole("link", { name: "Appeler" })).toHaveAttribute("href", "tel:+21622123456");
    await expect(courier.getByRole("article", { name: "Arrêt 014" })).toContainText("Annulée : ne la remettez pas.");
    await capture(courier, "c7-tournee.png", true);
    await courier.getByRole("article", { name: "Arrêt 014" }).getByRole("button", { name: "J’ai vu" }).click();
    await expect(courier.getByRole("article", { name: "Arrêt 014" })).toHaveCount(0);
    await first.getByRole("button", { name: "Je pars" }).click();
    const giving = courier.getByRole("dialog", { name: "Remise au destinataire" });
    const hand = first.getByRole("button", { name: "Remis à…" });
    await hand.click();
    // Échap ferme la feuille et rend le focus au bouton qui l’a ouverte
    await courier.keyboard.press("Escape");
    await expect(giving).toHaveCount(0);
    await expect(hand).toBeFocused();
    await first.getByRole("button", { name: "Absent" }).click();
    const absent = courier.getByRole("dialog", { name: "Non remis" });
    await absent.getByRole("button", { name: "Signaler à la boutique" }).click();
    await expect(absent.getByText("Choisissez une raison")).toBeVisible();
    await absent.getByRole("button", { name: "Fermer" }).click();
    await expect(absent).toHaveCount(0);
    await hand.click();
    await giving.getByRole("button", { name: "Confirmer la remise" }).click();
    await expect(giving.getByText("Indiquez qui a reçu le bouquet")).toBeVisible();
    await expect(giving.getByText("Cochez la somme reçue")).toBeVisible();
    await capture(courier, "c7-feuille-remise.png");
    // Un appui à côté de la feuille ne la ferme pas et ne perd pas la saisie
    await giving.getByLabel("Remis à").fill("Sonia");
    await courier.mouse.click(10, 10);
    await expect(giving.getByLabel("Remis à")).toHaveValue("Sonia");
    offline = true;
    await giving.getByLabel("Remis à").fill("Sonia Jlassi");
    await giving.getByLabel(/J’ai reçu/).check();
    await giving.getByRole("button", { name: "Confirmer la remise" }).click();
    await expect(giving).toHaveCount(0);
    await expect(courier.getByText("Hors ligne", { exact: true })).toBeVisible();
    await expect(courier.getByRole("status").filter({ hasText: "1 action gardée sur ce téléphone" })).toBeVisible();
    await expect(first).toContainText("En attente d’envoi");
    await expect(first).toContainText("Remis à Sonia Jlassi");
    await expect(courier.getByText("Espèces à remettre à la boutique")).toBeVisible();
    await capture(courier, "c7-hors-ligne.png", true);
    // La page rechargée garde la remise, et la renvoie avec le même identifiant
    await courier.reload();
    await expect(first).toContainText("Remis à Sonia Jlassi");
    offline = false;
    await courier.evaluate(() => window.dispatchEvent(new Event("online")));
    await expect(courier.getByRole("status").filter({ hasText: "gardée sur ce téléphone" })).toHaveCount(0);
    await expect(courier.getByRole("status").filter({ hasText: "1 remise enregistrée." })).toBeVisible();
    await expect(first).toContainText("Enregistrée");
    const deliveries = sent.filter(entry => entry.id === "d1" && entry.kind === "deliver");
    expect(deliveries.length).toBeGreaterThan(1);
    expect(new Set(deliveries.map(entry => entry.actionId)).size).toBe(1);
    expect(deliveries.at(-1)).toMatchObject({ deliveredTo: "Sonia Jlassi", collected: 68 });
    expect(cashHeld).toBe(68);
    const second = courier.getByRole("article", { name: "Arrêt 021" });
    await expect(second).toContainText("Déjà payé : rien à encaisser.");
    // Départ et remise faits hors ligne sur une commande annulée entre-temps
    offline = true;
    await second.getByRole("button", { name: "Je pars" }).click();
    await second.getByRole("button", { name: "Remis à…" }).click();
    await giving.getByLabel("Remis à").fill("Amal");
    await giving.getByRole("button", { name: "Confirmer la remise" }).click();
    offline = false;
    await courier.evaluate(() => window.dispatchEvent(new Event("online")));
    const refusal = courier.getByRole("alert").filter({ hasText: "Remise refusée · n° 021" });
    await expect(refusal).toContainText("annulée");
    // La remise est envoyée malgré le départ refusé : la boutique en est prévenue
    expect(sent.filter(entry => entry.id === "d2" && entry.kind === "deliver").length).toBeGreaterThan(0);
    await refusal.getByRole("button", { name: "J’ai vu" }).click();
    await expect(refusal).toHaveCount(0);
    // L'en-tête suit la livraison en cours ; le titre du premier créneau, passé, reste lisible
    const yesterday = new Date(Date.parse(`${today}T12:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
    const done = stop("d4", "030", { ...closed, status: "DELIVERED", deliveredTo: "Sonia", closedAt: `${today}T09:00:00Z` });
    stops.splice(0, stops.length, done, stop("d5", "031", { slotStart: "14:00", slotEnd: "16:00", status: "OUT" }));
    await courier.reload();
    const banner = courier.locator("header").first();
    await expect(banner).toContainText("14 h – 16 h");
    await expect(banner).not.toContainText("9 h – 12 h");
    await expect(courier.getByRole("heading", { level: 3, name: /9 h – 12 h/ })).not.toHaveClass(/sr-only/);
    await expect(courier.getByRole("heading", { level: 2, name: /14 h – 16 h/ })).not.toHaveClass(/sr-only/);
    // Un arrêt d'hier encore en route ne change pas la date de l'en-tête
    const dayNumber = date => new RegExp(`\\b${Number(date.slice(8))}\\b`);
    stops.splice(0, stops.length, stop("d6", "032", { date: yesterday, status: "OUT" }));
    await courier.reload();
    await expect(courier.getByRole("article", { name: "Arrêt 032" })).toBeVisible();
    await expect(banner).toContainText(dayNumber(today));
    await expect(banner).not.toContainText("9 h – 12 h");
    await expect(courier.getByRole("heading", { level: 2, name: dayNumber(yesterday) })).not.toHaveClass(/sr-only/);
    // Un livreur n'a que sa tournée
    await courier.goto(origin + "/cash");
    await courier.waitForURL("**/tour");
    await courier.close();

    // Affectation : cocher, ordonner, enregistrer d'un seul geste
    const boss = await openPage({ viewport: { width: 1440, height: 1000 } });
    const entry = (id, number, extra) => ({
      id, orderNumber: `BR-7-${number}`, slotStart: "09:00", name: "Sonia Jlassi", zone: "Midoun", bouquets: 1,
      amountDue: 68, isGift: false, status: "READY", delivery: null, ...extra,
    });
    const orders = [entry("o18", "018"), entry("o21", "021", { name: "Amal Démo", amountDue: 0, status: "PREPARING" })];
    const saved = [];
    const handovers = [];
    const accountChanges = [];
    let owed = 143;
    let stale = true;
    let loadFails = true;
    let paymentId = "p1";
    let moreMoney = true;
    const couriers = [{ id: "karim", name: "Karim", accessEndsOn: null, available: true }];
    const account = { id: "karim", email: "karim@example.test", name: "Karim", role: "COURIER", shop: "MIDOUN", isActive: true, mustChangePassword: false, createdAt: "2026-12-01T09:00:00Z" };
    const till = (id, amount, recordedByName) => ({
      id, amount, recordedByName, shop: "MIDOUN", paymentMethod: "CASH", paidAt: `${today}T10:15:00Z`,
    });
    await boss.route("**/fixture-api/**", route => {
      const { pathname, searchParams } = new URL(route.request().url());
      const method = route.request().method();
      if (pathname.endsWith("/admin/tours")) {
        if (method === "PUT") {
          const dto = route.request().postDataJSON();
          saved.push(dto);
          dto.orderIds.forEach((id, position) => {
            orders.find(order => order.id === id).delivery = {
              id: `d-${id}`, courierId: dto.courierId, courierName: "Karim", status: "ASSIGNED", position,
              failureReason: null, failureNote: null, closedAt: null,
            };
          });
        }
        return route.fulfill({ json: {
          date: searchParams.get("date") ?? today, shop: "MIDOUN", couriers, orders, slots: [{ start: "09:00", end: "12:00" }],
        } });
      }
      if (pathname.endsWith("/admin/tours/couriers/karim/load")) {
        return loadFails
          ? route.fulfill({ status: 500, json: { message: "Panne" } })
          : route.fulfill({ json: { pendingDeliveries: 2, cashHeld: owed } });
      }
      if (pathname.endsWith("/admin/cash-handovers/pending")) {
        return route.fulfill({ json: owed ? [{ courierId: "karim", courierName: "Karim", total: owed, payments: [
          { id: paymentId, orderId: "o18", orderNumber: "BR-7-018", amount: owed, paidAt: `${today}T08:42:00Z` },
        ] }] : [] });
      }
      if (pathname.endsWith("/admin/cash-handovers")) {
        const dto = route.request().postDataJSON();
        handovers.push(dto);
        if (stale) {
          stale = false;
          owed = 211;
          return route.fulfill({ status: 409, json: { message: "Le total a changé : un encaissement a été ajouté ou la remise est déjà enregistrée" } });
        }
        // Une première remise passe, et la même somme est aussitôt encaissée de nouveau
        if (moreMoney) {
          moreMoney = false;
          paymentId = "p2";
        } else owed = 0;
        return route.fulfill({ json: {} });
      }
      if (pathname.endsWith("/daily-payments")) {
        return route.fulfill({ json: {
          date: today, totalCollected: 143, fullyPaid: 143, partiallyPaid: 0, totalOrders: 0, totalRefunded: 0,
          netCollected: 143, netCash: 0, withCouriers: owed, cashBoxes: [], handovers: [],
          orders: [{ id: "o17", orderNumber: "BR-7-017", paymentHistory: [till("s1", 45, "Sana"), till("s0", 10, null)] }],
          refunds: [{ id: "r1", orderNumber: "BR-7-009", amount: 30, shop: "MIDOUN", refundedAt: `${today}T09:02:00Z`, recordedByName: "Sana" }],
        } });
      }
      if (pathname.endsWith("/admin/users")) return route.fulfill({ json: [account] });
      if (pathname.endsWith("/admin/users/karim") && method === "PATCH") {
        accountChanges.push(route.request().postDataJSON());
        return route.fulfill({ json: account });
      }
      return route.fulfill({ json: [] });
    });
    await boss.route("**/fixture-api/auth/**", fakeAuth());
    await signIn(boss, "gerant@example.test", "**/dashboard");
    await boss.goto(origin + "/tours");
    const free = boss.getByRole("region", { name: "À affecter" });
    const tour = boss.getByRole("region", { name: "Tournée" });
    await free.getByLabel(/n° 018/).check();
    await free.getByLabel(/n° 021/).check();
    await tour.getByRole("button", { name: "Monter la n° 021" }).click();
    await capture(boss, "c7-affectation.png", true);
    await boss.getByRole("button", { name: "Affecter à Karim" }).click();
    await expect(boss.getByText("Tournée enregistrée")).toBeVisible();
    expect(saved).toEqual([{ courierId: "karim", date: today, shop: "MIDOUN", slotStart: "09:00", orderIds: ["o21", "o18"], previous: [] }]);
    await expect(tour.getByRole("list", { name: "Arrêts" }).getByRole("listitem")).toHaveCount(2);

    // Sur téléphone, deux temps : cocher, puis ordonner, sans défilement horizontal
    await boss.setViewportSize({ width: 390, height: 844 });
    orders.push(entry("o16", "016", { name: "Mme Gharbi", zone: "Houmt Souk", amountDue: 0 }));
    await boss.reload();
    await expect(tour).toBeHidden();
    await free.getByLabel(/n° 016/).check();
    const compose = free.getByRole("button", { name: "Composer la tournée · 3" });
    const fits = () => boss.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
    expect(await fits()).toBe(true);
    await capture(boss, "c7-affectation-mobile.png", true);
    await compose.click();
    await expect(free).toBeHidden();
    await tour.getByRole("button", { name: "Monter la n° 016" }).click();
    await expect(tour.getByRole("list", { name: "Arrêts" }).getByRole("listitem").nth(1)).toContainText("n° 016");
    expect(await fits()).toBe(true);
    await capture(boss, "c7-tournee-mobile.png", true);
    // En tête de liste « Monter » se désactive, puis « Retirer » disparaît : Échap ferme quand même
    await tour.getByRole("button", { name: "Monter la n° 016" }).click();
    await boss.keyboard.press("Escape");
    await expect(compose).toBeFocused();
    await compose.click();
    await tour.getByRole("button", { name: "Retirer la n° 016" }).click();
    await boss.keyboard.press("Escape");
    await expect(free.getByRole("button", { name: "Composer la tournée · 2" })).toBeFocused();
    orders.pop();
    await boss.setViewportSize({ width: 1440, height: 1000 });

    // Un livreur qui ne peut plus répondre : sa commande se reprend d'ici
    orders[0].delivery = { ...orders[0].delivery, courierId: "ex", courierName: "Yassine", status: "OUT", stranded: true };
    await boss.reload();
    await expect(free).toContainText("Chez Yassine, qui ne peut plus répondre");
    await free.getByLabel(/n° 018/).check();
    await expect(boss.getByRole("button", { name: "Affecter à Karim" })).toBeEnabled();

    couriers.push({ id: "ex", name: "Yassine", accessEndsOn: null, available: false });
    orders.push(entry("o16", "016", { name: "Mme Gharbi" }));
    await boss.reload();
    await free.getByLabel(/n° 016/).check();
    await tour.getByRole("button", { name: /Yassine/ }).click();
    await expect(boss.getByRole("button", { name: "Affecter à Yassine" })).toBeDisabled();
    await expect(free).toContainText("L’accès de Yassine est fermé");
    await free.getByLabel(/n° 016/).uncheck();
    await expect(free.getByLabel(/n° 016/)).toBeDisabled();

    // Sur téléphone, sans aucun livreur disponible : les cases grisées s'expliquent
    couriers[0].available = false;
    await boss.setViewportSize({ width: 390, height: 844 });
    await boss.reload();
    await expect(free.getByLabel(/n° 016/)).toBeDisabled();
    await expect(free).toContainText("Aucun livreur disponible");
    couriers[0].available = true;
    couriers.pop();
    orders.pop();
    await boss.setViewportSize({ width: 1440, height: 1000 });

    // Caisse : l'écart s'explique, et un total périmé est refusé
    await boss.goto(origin + "/cash");
    const handover = boss.getByRole("article", { name: "Espèces de Karim" });
    const counted = handover.getByLabel("Montant compté (TND)");
    const record = handover.getByRole("button", { name: "Confirmer la réception des espèces" });
    const journal = boss.getByRole("list", { name: "En caisse" });
    await expect(journal.getByRole("listitem").filter({ hasText: "45,000" })).toContainText("Saisi par Sana · Midoun");
    await expect(journal.getByRole("listitem").filter({ hasText: "10,000" })).toContainText("Midoun");
    await expect(journal.getByRole("listitem").filter({ hasText: "10,000" })).not.toContainText("Saisi par");
    await expect(journal.getByRole("listitem").filter({ hasText: "Remboursement" })).toContainText("− 30,000");
    await boss.setViewportSize({ width: 390, height: 844 });
    expect(await fits()).toBe(true);
    await capture(boss, "c7-caisse-mobile.png", true);
    await boss.setViewportSize({ width: 1440, height: 1000 });
    await record.click();
    await expect(handover.getByText("Saisissez le montant compté")).toBeVisible();
    await counted.fill("138,000");
    await record.click();
    await expect(handover.getByText("Expliquez l’écart")).toBeVisible();
    await handover.getByLabel("Note sur l’écart").fill("Billet manquant");
    await capture(boss, "c7-remise.png", true);
    await record.click();
    const confirm = boss.getByRole("dialog", { name: "Confirmer la réception ?" });
    await expect(confirm).toContainText("138,000");
    await confirm.getByRole("button", { name: "Confirmer" }).click();
    await expect(handover.getByRole("alert").filter({ hasText: "Le total a changé" }).first()).toBeVisible();
    await expect(handover).toContainText("211,000");
    await counted.fill("211");
    await record.click();
    await confirm.getByRole("button", { name: "Confirmer" }).click();
    await expect(counted).toHaveValue("");
    // Même montant, autres sommes : c'est une autre remise
    await counted.fill("211");
    await record.click();
    await confirm.getByRole("button", { name: "Confirmer" }).click();
    await expect(boss.getByText("Tout est rentré")).toBeVisible();
    expect(handovers[1].requestId).not.toBe(handovers[2].requestId);
    handovers.pop();
    expect(handovers.map(({ expectedAmount, countedAmount, note }) => [expectedAmount, countedAmount, note])).toEqual([
      [143, 138, "Billet manquant"], [211, 211, undefined],
    ]);
    expect(handovers[0].requestId).not.toBe(handovers[1].requestId);

    // Couper un livreur : une lecture en panne ne vaut pas « rien chez lui »
    owed = 143;
    await boss.goto(origin + "/team");
    await boss.getByRole("button", { name: "Ouvrir le compte de Karim" }).click();
    const sheet = boss.getByRole("dialog", { name: "Karim" });
    // Une saisie restée à moitié ne part pas avec la coupure
    await sheet.getByLabel("E-mail de connexion").fill("karim@");
    await sheet.getByRole("button", { name: "Couper l’accès" }).click();
    await expect(sheet.getByText("Impossible de vérifier ses livraisons et son argent.")).toBeVisible();
    loadFails = false;
    await sheet.getByRole("button", { name: "Annuler" }).click();
    await expect(sheet.getByRole("button", { name: "Couper l’accès" })).toBeFocused();
    await sheet.getByRole("button", { name: "Couper l’accès" }).click();
    await expect(sheet).toContainText("2 livraisons à faire et 143,000");
    await expect(sheet.getByRole("button", { name: "Couper quand même" })).toBeVisible();
    await capture(boss, "c7-coupure.png");
    await sheet.getByRole("button", { name: "Couper quand même" }).click();
    await expect(boss.getByText("Accès coupé", { exact: true })).toBeVisible();
    expect(accountChanges).toEqual([{ isActive: false }]);
    await boss.close();
  }

  // ── C8 : le client sans e-mail se joint par WhatsApp ──
  {
    const phoneless = await openPage({ viewport: { width: 390, height: 844 } });
    const noEmail = { ...order, customerEmail: "", customerPhone: "+21620000111", statusHistory: [] };
    // Un jeton réel : 64 caractères sans coupure possible
    const link = `https://boura.tn/order-confirmation/BR-TEST-1284#token=${"a1b2c3d4".repeat(8)}`;
    await phoneless.route("**/fixture-api/**", route => {
      const { pathname } = new URL(route.request().url());
      if (pathname.endsWith("/admin/orders/pilot/messages")) {
        return route.fulfill({ json: {
          phone: "+21620000111", customerName: "Cliente Démo", messages: [
            { kind: "CONFIRMED", label: "Commande confirmée", blocked: null, text: `Votre commande est confirmée.\nSuivi : ${link}` },
            { kind: "REMINDER", label: "Rappel de paiement", blocked: "Il manque le RIB dans les réglages : le message serait incomplet.", text: "" },
          ],
        } });
      }
      if (pathname.endsWith("/admin/orders/pilot")) return route.fulfill({ json: noEmail });
      return route.fulfill({ json: [] });
    });
    await phoneless.route("**/fixture-api/auth/**", fakeAuth());
    await phoneless.goto(origin + "/login");
    await phoneless.getByLabel("E-mail", { exact: true }).fill("gerant@example.test");
    await phoneless.getByLabel("Mot de passe", { exact: true }).fill("Password-123!");
    await phoneless.getByRole("button", { name: "Se connecter" }).click();
    await phoneless.waitForURL("**/dashboard");

    // Ouverte après une réservation, la fiche propose tout de suite le message
    await phoneless.goto(origin + "/orders/pilot?message=CONFIRMED");
    const dialog = phoneless.getByRole("dialog", { name: "Message WhatsApp" });
    await expect(dialog).toContainText("Votre commande est confirmée.");
    const href = await dialog.getByRole("link", { name: "Ouvrir WhatsApp" }).getAttribute("href");
    expect(href).toBe(`https://wa.me/21620000111?text=${encodeURIComponent(`Votre commande est confirmée.\nSuivi : ${link}`)}`);
    await capture(phoneless, "c8-whatsapp.png");
    for (const [width, height] of [[320, 640], [1440, 900], [390, 844]]) {
      await phoneless.setViewportSize({ width, height });
      expect([width, await dialog.evaluate(element => element.scrollWidth - element.clientWidth)]).toEqual([width, 0]);
      for (const control of [dialog.getByRole("link", { name: "Ouvrir WhatsApp" }), dialog.getByRole("button", { name: "Copier le texte" })]) {
        await control.focus();
        await expect(control).toBeFocused();
        await expectWithinViewport(control);
      }
      // Rien n'est tronqué : le texte entier est à l'écran
      await expect(dialog.getByLabel("Texte du message")).toHaveText(`Votre commande est confirmée.\nSuivi : ${link}`, { useInnerText: true });
      await capture(phoneless, `c8-whatsapp-${width}.png`);
    }
    await phoneless.context().grantPermissions(["clipboard-read", "clipboard-write"], { origin });
    await dialog.getByRole("button", { name: "Copier le texte" }).click();
    expect(await phoneless.evaluate(() => navigator.clipboard.readText())).toBe(`Votre commande est confirmée.\nSuivi : ${link}`);
    await dialog.getByRole("button", { name: "Fermer" }).click();
    await expect(phoneless.getByRole("main")).toHaveCount(1);
    await expect(phoneless.locator("main main")).toHaveCount(0);
    await phoneless.getByRole("button", { name: "Préparer le message" }).click();
    await dialog.getByRole("button", { name: "Rappel de paiement" }).click();
    await expect(dialog.getByRole("alert")).toContainText("Il manque le RIB");
    await expect(dialog.getByRole("link", { name: "Ouvrir WhatsApp" })).toHaveCount(0);
    await dialog.getByRole("button", { name: "Fermer" }).click();
    await phoneless.getByRole("button", { name: "Préparer le message" }).click();
    await expect(dialog).toBeVisible();
    await phoneless.close();
  }

  expect(cspViolations).toEqual([]);

  // Une adresse qui ressemble à un fichier reste une page, avec la même politique
  for (const path of ["/orders/x.png", "/orders/x.svg", "/bouquets/x.ico"]) {
    const policy = (await fetch(origin + path)).headers.get("content-security-policy");
    expect([path, policy?.includes("nonce-") ?? false]).toEqual([path, true]);
  }

  // Un script glissé dans la page, par une faille d'affichage, ne doit pas s'exécuter
  const blocked = [];
  const probe = await openPage({}, blocked);
  await probe.route(origin + "/login", async route => {
    const response = await route.fetch();
    const injected = '<script>window.injected = true</script><img src="/absente" onerror="window.injected = true">';
    await route.fulfill({ response, body: (await response.text()).replace("</body>", injected + "</body>") });
  });
  await probe.goto(origin + "/login");
  await expect.poll(() => blocked.map(violation => violation.split(" ")[0]).sort()).toEqual(["script-src-attr", "script-src-elem"]);
  expect(await probe.evaluate(() => window.injected)).toBeUndefined();
  await probe.close();
} finally {
  await browser.close();
}
