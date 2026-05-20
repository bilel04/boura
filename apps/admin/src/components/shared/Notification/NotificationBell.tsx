"use client";

import { useNotificationsStore } from "@/stores/notif-store";
import { useState } from "react";
import { NotificationPanel } from "./NotificationPanel";
import { Bell } from "lucide-react";
import { Button } from "@/components/ui/button";

export function NotificationBell() {
  const [panelOpen, setPanelOpen] = useState(false);
  const unreadCount = useNotificationsStore((s) => s.unreadCount());

  return (
    <div className="relative">
      <Button
        onClick={() => setPanelOpen((v) => !v)}
        className="relative p-2 text-on-surface-variant hover:bg-surface-container rounded-lg transition-colors"
        aria-label={`Notifications${unreadCount > 0 ? ` — ${unreadCount} non lues` : ""}`}
        variant="outline"
        size="lg"
      >
        <Bell></Bell>

        {unreadCount > 0 && (
          <span className="absolute top-0 right-0  min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-on-error text-[10px] font-semibold flex items-center justify-center leading-none">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </Button>

      <NotificationPanel open={panelOpen} onClose={() => setPanelOpen(false)} />
    </div>
  );
}
