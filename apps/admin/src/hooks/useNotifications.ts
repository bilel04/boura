"use client";

import { useEffect, useRef } from "react";
import { io, Socket } from "socket.io-client";
import { getSession } from "next-auth/react";
import { useUnreadNotifications } from "@/queries/notifications";
import type { Notification } from "@/types/notification";
import { useNotificationsStore } from "@/stores/notif-store";

export function useNotifications() {
  const socketRef = useRef<Socket | null>(null);
  const { setInitial, addNew } = useNotificationsStore();
  const { data: initialNotifications } = useUnreadNotifications();

  // Charger les notifs non lues depuis l'API au montage
  useEffect(() => {
    if (initialNotifications) {
      setInitial(initialNotifications);
    }
  }, [initialNotifications, setInitial]);

  // Connexion Socket.io
  useEffect(() => {
    let mounted = true;

    async function connect() {
      // getSession() lit le cookie httpOnly via NextAuth
      // et retourne l'objet session contenant session.accessToken (JWT NestJS)
      const session = await getSession();

      if (!session?.accessToken || !mounted) return;
      const socket = io(`${process.env.NEXT_PUBLIC_API_URL}/notifications`, {
        auth: {
          // Le token JWT NestJS passé dans socket.auth
          // — récupéré depuis la session NextAuth, jamais depuis localStorage
          token: session.accessToken,
        },
        transports: ["websocket"],
        reconnection: true,
        reconnectionAttempts: 5,
        reconnectionDelay: 2000,
      });

      socket.on("connect", () => {
        console.log("[WS] Connecté au gateway notifications");
      });

      socket.on("notification:new", (notification: Notification) => {
        if (mounted) addNew(notification);
      });

      socket.on("disconnect", (reason) => {
        console.log("[WS] Déconnecté :", reason);
      });

      socket.on("connect_error", (err) => {
        console.error("[WS] Erreur de connexion :", err.message);
      });

      socketRef.current = socket;
    }

    connect();

    return () => {
      mounted = false;
      socketRef.current?.disconnect();
      socketRef.current = null;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
}
