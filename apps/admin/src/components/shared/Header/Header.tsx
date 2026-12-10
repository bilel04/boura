"use client";

import Link from "next/link";
import { useSession } from "next-auth/react";
import { usePathname } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Menu, Settings } from "lucide-react";
import { NotificationBell } from "../Notification/NotificationBell";
import { useSidebar } from "../Sidebar/SidebarContext";

interface HeaderProps {
  title: string;
  subtitle?: string;
}

export function Header({ title, subtitle }: HeaderProps) {
  const pathname = usePathname();
  const { data: session } = useSession();
  const settings = pathname === "/settings";
  const dashboard = pathname === "/dashboard";
  const { isOpen, toggle } = useSidebar();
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
      <div className="px-4 lg:px-8 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          {/* Burger — mobile uniquement */}
          <button
            onClick={toggle}
            className="lg:hidden min-h-11 min-w-11 inline-grid place-items-center rounded-lg text-on-surface-variant hover:bg-surface-container transition-colors"
            aria-label="Ouvrir le menu"
            aria-controls="admin-sidebar"
            aria-expanded={isOpen}
          >
            <Menu className="w-5 h-5" />
          </button>

          {dashboard && (
            <div>
              <h1 className="text-lg sm:text-xl font-bold text-on-surface font-headline">
                {title}
              </h1>
              {subtitle && (
                <p className="text-xs sm:text-sm text-on-surface-variant mt-0.5">{subtitle}</p>
              )}
            </div>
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
          <NotificationBell />

          {!settings && session?.user?.role === "ADMIN" && !session.user.mustChangePassword && (
            <Button asChild variant="outline" className="size-11 rounded-full">
              <Link href="/settings" aria-label="Ouvrir les réglages">
                <Settings aria-hidden className="size-5" />
              </Link>
            </Button>
          )}
        </div>
      </div>
    </header>
  );
}
