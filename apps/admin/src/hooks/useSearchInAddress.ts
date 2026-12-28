import { useEffect, useRef, useState } from "react";

const PAUSE = 400;

/**
 * Un champ de recherche gardé dans l'adresse. La saisie s'affiche tout de suite ;
 * l'adresse suit après une pause, ou dès le prochain clic : écrite pendant une
 * navigation, elle l'annulerait.
 */
export function useSearchInAddress(address: string, write: (search: string) => void) {
  const [text, setText] = useState(address);
  const [seen, setSeen] = useState(address);
  const [written, setWritten] = useState(address);
  if (address !== seen) {
    setSeen(address);
    // Notre propre écriture qui arrive ne remplace pas ce qui a été tapé depuis ;
    // tout autre changement (retour, lien du menu) s'impose au champ
    if (address !== written) {
      setText(address);
      setWritten(address);
    }
  }
  const pending = useRef<{ timer: ReturnType<typeof setTimeout>; flush: () => void } | null>(null);

  function cancel() {
    if (pending.current) clearTimeout(pending.current.timer);
    pending.current = null;
  }

  useEffect(() => {
    // En capture : avant que le lien ou la ligne cliquée ne lance la navigation
    const leave = () => pending.current?.flush();
    document.addEventListener("click", leave, true);
    return () => {
      document.removeEventListener("click", leave, true);
      if (pending.current) clearTimeout(pending.current.timer);
      pending.current = null;
    };
  }, []);

  function type(value: string) {
    cancel();
    setText(value);
    const flush = () => {
      cancel();
      setWritten(value);
      write(value);
    };
    pending.current = { timer: setTimeout(flush, PAUSE), flush };
  }

  /** Vide le champ sans écrire : l'appelant remet l'adresse entière à zéro. */
  function clear() {
    cancel();
    setText("");
    setWritten("");
  }

  return { text, type, clear };
}
