"use client";

import { notificationKeys } from "@/queries/notifications";
import { useNotificationsStore } from "@/stores/notif-store";
import type { Notification } from "@/types/notification";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { io } from "socket.io-client";
import type { Socket } from "socket.io-client";

export function useNotifications(adminId: string) {
  const queryClient = useQueryClient();
  const addNew = useNotificationsStore((state) => state.addNew);
  const clear = useNotificationsStore((state) => state.clear);

  useEffect(() => {
    let mounted = true;
    let socket: Socket | undefined;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let connectedAt = 0;
    let quickCuts = 0;
    const refresh = () =>
      queryClient.invalidateQueries({
        queryKey: notificationKeys.forAdmin(adminId),
      });

    function connect() {
      socket = io(`${process.env.NEXT_PUBLIC_API_URL}/notifications`, {
        // Le cookie de session accompagne la connexion
        withCredentials: true,
        transports: ["websocket"],
        reconnectionAttempts: 5,
        reconnectionDelay: 2000,
      });
      socket.on("connect", () => {
        connectedAt = Date.now();
        void refresh();
      });
      // Une coupure décidée par le serveur (session close) ne relance rien d'elle-même.
      // Cinq coupures rapprochées : le compte est refusé, inutile d'insister.
      socket.on("disconnect", (reason) => {
        if (reason !== "io server disconnect" || !mounted) return;
        quickCuts = Date.now() - connectedAt < 30_000 ? quickCuts + 1 : 0;
        if (quickCuts < 5) {
          retry = setTimeout(() => socket?.connect(), quickCuts * 2000);
        }
      });
      socket.on("notification:new", (notification: Notification) => {
        if (!mounted) return;
        addNew(notification);
        void refresh();
      });
    }
    connect();

    return () => {
      mounted = false;
      clearTimeout(retry);
      socket?.disconnect();
      clear();
    };
  }, [adminId, addNew, clear, queryClient]);
}
