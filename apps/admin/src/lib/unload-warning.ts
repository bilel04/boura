/** Alerte du navigateur avant de recharger ou fermer une page à saisie non enregistrée. */
function warn(event: BeforeUnloadEvent) {
  event.preventDefault();
}

export function warnOnUnload() {
  window.addEventListener("beforeunload", warn);
}

/** Aussi avant un départ déjà confirmé, pour ne pas demander deux fois. */
export function stopUnloadWarning() {
  window.removeEventListener("beforeunload", warn);
}
