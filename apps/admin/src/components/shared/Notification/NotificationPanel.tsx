"use client";

import { Button } from "@/components/ui/button";
import { useMarkAllAsRead } from "@/queries/notifications";
import { useNotificationsStore } from "@/stores/notif-store";
import type { Notification } from "@/types/notification";
import { CircleOff, X } from "lucide-react";
import { useState } from "react";
import { NotificationDetailModal } from "./NotificationDetailModal";
import { NotificationItem } from "./NotificationItem";

interface NotificationPanelProps {
  open: boolean;
  onClose: () => void;
}

export function NotificationPanel({ open, onClose }: NotificationPanelProps) {
  const notifications = useNotificationsStore((s) => s.notifications);
  const markAllAsReadStore = useNotificationsStore((s) => s.markAllAsRead);
  const unreadCount = useNotificationsStore((s) => s.unreadCount());
  const { mutate: markAllAsReadApi, isPending } = useMarkAllAsRead();
  const [selectedNotif, setSelectedNotif] = useState<Notification | null>(null);

  function handleMarkAllAsRead() {
    markAllAsReadStore();
    markAllAsReadApi();
  }

  if (!open) return null;

  return (
    <>
      <div className="fixed inset-0 z-30" onClick={onClose} />

      <div className="fixed sm:absolute top-16 sm:top-full left-2 right-2 sm:left-auto sm:right-0 sm:mt-2 sm:w-80 bg-surface-container-lowest border border-outline-variant rounded-xl shadow-lg z-40 flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-outline-variant">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-on-surface">
              Notifications
            </h2>
            {unreadCount > 0 && (
              <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-red-500">
                {unreadCount}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {unreadCount > 0 && (
              <Button
                onClick={handleMarkAllAsRead}
                disabled={isPending}
                className="text-xs text-primary font-medium hover:underline underline-offset-4 disabled:opacity-50"
                variant="outline"
              >
                Tout marquer lu
              </Button>
            )}
            <Button
              onClick={onClose}
              className="p-1 text-outline hover:text-on-surface transition-colors"
              variant="outline"
            >
              <X className="w-4 h-4" />
            </Button>
          </div>
        </div>

        <div className="overflow-y-auto max-h-[60vh] sm:max-h-[400px]">
          {notifications.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-on-surface-variant">
              <CircleOff className="w-10 h-10 mb-2" />
              <p className="text-sm">Aucune notification</p>
            </div>
          ) : (
            notifications.map((notif) => (
              <NotificationItem
                key={notif.id}
                notification={notif}
                onOpen={setSelectedNotif}
              />
            ))
          )}
        </div>
      </div>

      {selectedNotif && (
        <NotificationDetailModal
          notification={selectedNotif}
          onClose={() => setSelectedNotif(null)}
          onNavigate={() => {
            setSelectedNotif(null);
            onClose();
          }}
        />
      )}
    </>
  );
}
