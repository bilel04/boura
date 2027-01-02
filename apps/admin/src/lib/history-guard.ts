/**
 * Retient le bouton « Retour » (navigateur ou téléphone) tant qu'une saisie
 * n'est pas enregistrée : une entrée d'historique est ajoutée par-dessus la
 * page, et « Retour » ne retire que celle-ci. Next.js accepte `pushState`
 * sans recharger la page (docs, « Native History API »).
 */
const MARK = "bouraUnsaved";

let wanted = false; // une saisie est à protéger
let present = false; // notre entrée est dans l'historique
let leaving = false; // notre propre `back()` est en route
let onBack: (() => void) | null = null;
const waiters: (() => void)[] = [];
let listening = false;

const onTop = () => window.history.state?.[MARK] === true;

// Un niveau au-dessus de la saisie, pour l'aperçu : « Retour » ne ferme que lui
const LAYER = "bouraLayer";
let layer: (() => void) | null = null;
let layerLeaving = false; // notre `back()` qui retire ce niveau
let layerDrop = false; // retrait demandé, pas encore fait
const onLayer = () => window.history.state?.[LAYER] === true;

function listen() {
  if (listening) return;
  window.addEventListener("popstate", handlePop);
  listening = true;
}

function sync() {
  // Tant que le niveau du dessus est là, la saisie attend son retrait
  if (leaving || layerLeaving || (layer && onLayer())) return;
  if (wanted && !present) {
    window.history.pushState({ [MARK]: true }, "", window.location.href);
    present = true;
  } else if (!wanted && present) {
    present = false;
    // Une navigation a pu passer par-dessus : reculer l'annulerait
    if (onTop()) {
      leaving = true;
      window.history.back();
      return;
    }
  }
  if (!wanted) waiters.splice(0).forEach((done) => done());
}

function handlePop() {
  if (layerLeaving) {
    layerLeaving = false;
    if (layer) holdBack(layer);
    else if (wanted || waiters.length) sync();
  } else if (layer && !onLayer()) {
    const close = layer;
    layer = null;
    close();
    if (wanted || waiters.length) sync();
  } else if (leaving) {
    leaving = false;
    sync();
  } else if (present && !onTop()) {
    // « Retour » a retiré notre entrée : on la remet, puis on demande
    present = false;
    sync();
    onBack?.();
  }
}

export function protectBack(handler: () => void) {
  listen();
  onBack = handler;
  wanted = true;
  sync();
}

/** Retire la protection ; la promesse aboutit quand l'historique est à jour. */
export function releaseBack(): Promise<void> {
  wanted = false;
  onBack = null;
  return new Promise((done) => {
    waiters.push(done);
    sync();
  });
}

/**
 * « Retour » appelle `close` et rien d'autre. La fonction rendue retire ce
 * niveau quand l'écran a été fermé autrement.
 */
export function holdBack(close: () => void): () => void {
  listen();
  layer = close;
  layerDrop = false;
  if (!onLayer() && !layerLeaving) {
    const state = present && onTop() ? { [MARK]: true } : {};
    window.history.pushState({ ...state, [LAYER]: true }, "", window.location.href);
  }
  return () => {
    if (layer !== close) return;
    layerDrop = true;
    // Repris aussitôt (double effet de React) : l'entrée reste en place
    queueMicrotask(() => {
      if (!layerDrop || layer !== close) return;
      layer = null;
      layerDrop = false;
      if (onLayer()) {
        layerLeaving = true;
        window.history.back();
      } else if (wanted || waiters.length) sync();
    });
  };
}
