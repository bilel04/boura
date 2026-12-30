import { createServer } from "node:http";
import { readApi, SHOP_INFO } from "./api";
import { API_DOWN, MOCK_API_URL, OPENING } from "./env";

const shopInfo = OPENING
  ? {
      ...SHOP_INFO,
      houmtSoukActive: "true",
      houmtSoukAddress: "Marina Houmt Souk",
      houmtSoukOpeningDate: "2027-01-10",
      houmtSoukOpeningStart: "11:00",
      houmtSoukOpeningEnd: "17:00",
    }
  : SHOP_INFO;

/**
 * Les pages sont rendues par le serveur Next.js, dont les appels échappent à
 * l'interception du navigateur : ce petit serveur leur sert les mêmes données.
 */
export default async function startMockApi() {
  const server = createServer((request, response) => {
    const url = new URL(request.url ?? "/", MOCK_API_URL);
    const down = API_DOWN && url.pathname.endsWith("/shop-info");
    const read = down ? { status: 503, body: {} } : readApi(url, shopInfo);
    response.writeHead(read?.status ?? 404, {
      "content-type": "application/json",
      "access-control-allow-origin": "*",
    });
    response.end(JSON.stringify(read?.body ?? {}));
  });
  await new Promise<void>((resolve) => server.listen(Number(new URL(MOCK_API_URL).port), resolve));

  return () => new Promise<void>((resolve) => server.close(() => resolve()));
}
