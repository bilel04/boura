"use client"

import { Toaster as Sonner, type ToasterProps } from "sonner"
import { CircleCheckIcon, InfoIcon, TriangleAlertIcon, Loader2Icon } from "lucide-react"

/** Messages temporaires à la charte ; leurs couleurs sont dans `globals.css`. */
const Toaster = (props: ToasterProps) => (
  <Sonner
    // Pas de thème sombre : sans cela, un poste en mode sombre noircit les messages
    theme="light"
    position="bottom-right"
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

/** À passer à `onInteractOutside` : fermer un message ne doit pas fermer la fenêtre ouverte. */
function keepOpenOnToast(event: Event) {
  if ((event.target as Element | null)?.closest("[data-sonner-toaster]")) event.preventDefault()
}

export { Toaster, keepOpenOnToast }
