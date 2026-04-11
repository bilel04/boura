"use client";

import { Button } from "@/components/ui/button";
import { Bell, Settings } from "lucide-react";
import { NotificationBell } from "../Notification/NotificationBell";

interface HeaderProps {
  title: string;
  subtitle?: string;
}

export function Header({ title, subtitle }: HeaderProps) {
  const today = new Date().toLocaleDateString("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  // Capitalize first letter
  const todayFormatted = today.charAt(0).toUpperCase() + today.slice(1);

  return (
    <header className="bg-surface-container-lowest border-b border-outline-variant sticky top-0 z-10">
      <div className="px-8 py-4 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-on-surface font-headline">
            {title}
          </h1>
          {subtitle && (
            <p className="text-sm text-on-surface-variant mt-0.5">{subtitle}</p>
          )}
        </div>

        <div className="flex items-center gap-3">
          {/* Date */}
          <div className="text-right hidden md:block">
            <p className="text-sm font-medium text-on-surface">
              {todayFormatted}
            </p>
          </div>

          {/* Notifications */}
          {/* <Button
            className="relative p-2 text-on-surface-variant hover:bg-surface-container rounded-lg transition-colors"
            title="Notifications"
            variant="outline"
          >
            <Bell className="w-5 h-5"></Bell>
            <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-error rounded-full" />
          </Button> */}
           <NotificationBell />

          {/* Settings */}
          <Button
            className="p-2 text-on-surface-variant hover:bg-surface-container rounded-lg transition-colors"
            title="Paramètres"
            variant="outline"
            size={"lg"}
          >
            <Settings ></Settings>
          </Button>
        </div>
      </div>
    </header>
  );
}
