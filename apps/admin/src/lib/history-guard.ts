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

function sync() {
  if (leaving) return;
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
  if (leaving) {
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
  if (!listening) {
    window.addEventListener("popstate", handlePop);
    listening = true;
  }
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
