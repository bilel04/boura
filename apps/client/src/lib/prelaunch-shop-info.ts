import { SITE, type ShopInfo } from "@/lib/site";

/**
 * Coordonnées de la page de pré-lancement. À la compilation, une API injoignable
 * laisse les valeurs de repli. Ensuite l'erreur remonte : Next.js garde alors la
 * dernière page réussie, avec les coordonnées de l'admin.
 */
export async function prelaunchShopInfo(
  load: () => Promise<ShopInfo>,
  phase = process.env.NEXT_PHASE,
): Promise<ShopInfo> {
  try {
    return await load();
  } catch (error) {
    if (phase === "phase-production-build") return SITE;
    throw error;
  }
}
