"use client"

import { useSyncExternalStore } from "react"
import { Toaster as Sonner, type ToasterProps } from "sonner"
import { CircleCheckIcon, InfoIcon, TriangleAlertIcon, Loader2Icon } from "lucide-react"

// La largeur à partir de laquelle Sonner étale ses messages sur tout l'écran
const PHONE = "(max-width: 600px)"

function subscribe(onChange: () => void) {
  const query = window.matchMedia(PHONE)
  query.addEventListener("change", onChange)
  return () => query.removeEventListener("change", onChange)
}

const usePhone = () => useSyncExternalStore(subscribe, () => window.matchMedia(PHONE).matches, () => false)

/** Messages temporaires à la charte ; leurs couleurs sont dans `globals.css`. */
function Toaster(props: ToasterProps) {
  const phone = usePhone()
  return (
    <Sonner
      // Pas de thème sombre : sans cela, un poste en mode sombre noircit les messages
      theme="light"
      // En bas d’un téléphone, ils couvriraient les boutons d’action
      position={phone ? "top-center" : "bottom-right"}
      closeButton
      className="toaster group"
      icons={{
        success: <CircleCheckIcon className="size-5" />,
        info: <InfoIcon className="size-5" />,
        warning: <TriangleAlertIcon className="size-5" />,
        error: <TriangleAlertIcon className="size-5" />,
        loading: <Loader2Icon className="size-5 animate-spin" />,
      }}
      toastOptions={{ closeButtonAriaLabel: "Fermer" }}
      {...props}
    />
  )
}

/** À passer à `onInteractOutside` : fermer un message ne doit pas fermer la fenêtre ouverte. */
function keepOpenOnToast(event: Event) {
  if ((event.target as Element | null)?.closest("[data-sonner-toaster], [data-app-toast]")) event.preventDefault()
}

export { Toaster, keepOpenOnToast }
