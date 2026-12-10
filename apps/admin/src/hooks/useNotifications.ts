"use client";

import { getAccessToken } from "@/lib/api/session-refresh";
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
    const refresh = () =>
      queryClient.invalidateQueries({
        queryKey: notificationKeys.forAdmin(adminId),
      });

    async function connect() {
      const token = await getAccessToken().catch(() => null);
      if (!token || !mounted) return;
      socket = io(`${process.env.NEXT_PUBLIC_API_URL}/notifications`, {
        auth: { token },
        transports: ["websocket"],
        reconnectionAttempts: 5,
        reconnectionDelay: 2000,
      });
      socket.on("connect", refresh);
      socket.on("notification:new", (notification: Notification) => {
        if (!mounted) return;
        addNew(notification);
        void refresh();
      });
    }
    void connect();

    return () => {
      mounted = false;
      socket?.disconnect();
      clear();
    };
  }, [adminId, addNew, clear, queryClient]);
}
