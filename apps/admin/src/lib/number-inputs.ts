/**
 * Évite « 05 » dans les champs numériques : un champ à 0 est sélectionné au
 * focus, et les zéros de tête sont retirés sans gêner la saisie de « 0.5 ».
 */
export function fixNumberInputs(): () => void {
  const isNumber = (target: EventTarget | null): target is HTMLInputElement =>
    target instanceof HTMLInputElement && target.type === "number";

  function select(event: Event) {
    const input = event.target;
    // Différé : le relâchement du clic annulerait la sélection
    if (isNumber(input) && input.value !== "" && Number(input.value) === 0) {
      setTimeout(() => input.select());
    }
  }

  // La valeur avant la frappe distingue « 5 tapé après 0 » de « 0 tapé devant 5 pour écrire 0.5 »
  let before = "";

  function remember(event: Event) {
    if (isNumber(event.target)) before = event.target.value;
  }

  function write(input: HTMLInputElement) {
    const value = input.value.replace(/^(-?)0+(?=\d)/, "$1");
    if (value === input.value) return false;
    // Le setter natif laisse React voir le changement et appeler onChange
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(input, value);
    return true;
  }

  // Pendant la saisie, seul un zéro qui était seul dans le champ est retiré
  function stripLoneZero(event: Event) {
    const input = event.target;
    if (!isNumber(input) || !(event as InputEvent).inputType?.startsWith("insert")) return;
    if (before === "0" || before === "-0") write(input);
  }

  // Les autres zéros de tête partent quand on quitte le champ
  function stripOnLeave(event: Event) {
    const input = event.target;
    if (isNumber(input) && write(input)) input.dispatchEvent(new Event("input", { bubbles: true }));
  }

  document.addEventListener("focusin", select);
  document.addEventListener("click", select);
  document.addEventListener("beforeinput", remember, true);
  document.addEventListener("input", stripLoneZero, true);
  document.addEventListener("focusout", stripOnLeave);
  return () => {
    document.removeEventListener("focusin", select);
    document.removeEventListener("click", select);
    document.removeEventListener("beforeinput", remember, true);
    document.removeEventListener("input", stripLoneZero, true);
    document.removeEventListener("focusout", stripOnLeave);
  };
}
