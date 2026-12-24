"use client";

import { useEffect } from "react";
import { io } from "socket.io-client";

/** Prévient quand une commande a changé ; aucune donnée ne passe par ce canal. */
export function useWorkshopSignal(onChange: () => void) {
  useEffect(() => {
    const socket = io(`${process.env.NEXT_PUBLIC_API_URL}/notifications`, {
      // Le cookie de session accompagne la connexion
      withCredentials: true,
      transports: ["websocket"],
      reconnectionAttempts: 5,
      reconnectionDelay: 2000,
    });
    socket.on("workshop:changed", onChange);
    // Ce qui a changé pendant une coupure se relit à la reconnexion
    socket.on("connect", onChange);
    return () => {
      socket.disconnect();
    };
  }, [onChange]);
}
