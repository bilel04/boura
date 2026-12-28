/**
 * Fait glisser d’une place à l’autre les éléments nommés (`view-transition-name`).
 * Sans l’API, ou si l’appareil demande moins de mouvement, le changement est immédiat.
 */
export async function withViewTransition(update: () => void) {
  if (!document.startViewTransition || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    update();
    return;
  }
  const transition = document.startViewTransition(async () => {
    update();
    // TanStack Query prévient l’écran au tour suivant : lui laisser le temps de se redessiner
    await new Promise((resolve) => setTimeout(resolve, 30));
  });
  // Un onglet en arrière-plan saute l’animation : le changement, lui, a bien eu lieu.
  // `ready` est alors rejeté aussitôt : l’écouter avant d’attendre quoi que ce soit
  transition.ready.catch(() => undefined);
  await transition.updateCallbackDone.catch(() => undefined);
}
