// API du pré-lancement : la seule route que la page lit, pendant la compilation aussi.
// Le téléphone diffère de celui du code, pour voir que la page montre celui de l'API.
import { createServer } from "node:http";

const SHOP_INFO = {
  phone: "+216 55 111 222",
  instagram: "https://www.instagram.com/boura_by_cha",
  facebook: "https://www.facebook.com/EntretienJardinVentePlanteDecor",
};

createServer((request, response) => {
  const found = request.url === "/api/shop-info";
  response.writeHead(found ? 200 : 404, { "content-type": "application/json" });
  response.end(JSON.stringify(found ? SHOP_INFO : {}));
}).listen(3999);
