import { fetchShopInfo } from "@/lib/api/server";
import { openingIcs } from "@/lib/opening-ics";
import { SITE_URL } from "@/lib/seo";

// Servi par le site : un fichier fabriqué dans le navigateur passe mal depuis Instagram
export async function GET() {
  const shop = await fetchShopInfo();
  const { houmtSoukOpeningDate: date, houmtSoukOpeningStart: start, houmtSoukOpeningEnd: end } = shop;
  if (shop.houmtSoukActive !== "true" || !shop.houmtSoukAddress || !date || !start || !end) {
    return new Response("Introuvable", { status: 404 });
  }

  const body = openingIcs({
    date,
    start,
    end,
    address: shop.houmtSoukAddress.replace(/\s*\n\s*/g, ", "),
    url: `${SITE_URL}/houmt-souk`,
    stamp: Date.now(),
  });
  return new Response(body, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'inline; filename="boura-houmt-souk.ics"',
    },
  });
}
