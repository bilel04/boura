// ─── Extra keyframes (injected once) ─────────────────────────────────────────
// On réutilise les keyframes de globals.css (fade-in, fade-in-up, fade-in-scale,
// scale-in) et on ajoute uniquement ce qui n'existe pas encore.

import { useEffect } from "react";

const EXTRA_KEYFRAMES = `
@keyframes step-enter-forward {
  from { transform: translateX(32px); opacity: 0; }
  to   { transform: translateX(0);    opacity: 1; }
}
@keyframes step-enter-backward {
  from { transform: translateX(-32px); opacity: 0; }
  to   { transform: translateX(0);     opacity: 1; }
}
@keyframes zone-expand {
  from { opacity: 0; max-height: 0;     transform: translateY(-6px); }
  to   { opacity: 1; max-height: 120px; transform: translateY(0);    }
}
@keyframes error-pop {
  from { opacity: 0; transform: translateY(-4px) scale(0.97); }
  to   { opacity: 1; transform: translateY(0)    scale(1);    }
}
`;

export function useExtraKeyframes() {
  useEffect(() => {
    if (document.getElementById("walkin-modal-kf")) return;
    const style = document.createElement("style");
    style.id = "walkin-modal-kf";
    style.textContent = EXTRA_KEYFRAMES;
    document.head.appendChild(style);
  }, []);
}