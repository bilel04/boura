"use client";

import { Button } from "@/components/ui/button";
import { Menu, Settings } from "lucide-react";
import { useSession } from "next-auth/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { NotificationBell } from "../Notification/NotificationBell";
import { useSidebar } from "../Sidebar/SidebarContext";

const boutiqueDate = new Intl.DateTimeFormat("fr-FR", {
  timeZone: "Africa/Tunis",
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
});

export function AdminHeader() {
  const pathname = usePathname();

  if (
    pathname === "/orders" ||
    pathname === "/inventory" ||
    pathname === "/bouquets" ||
    pathname === "/categories" ||
    pathname === "/colors"
  )
    return null;

  return (
    <Header title={pathname === "/dashboard" ? "Tableau de bord" : undefined} />
  );
}

interface HeaderProps {
  title?: string;
  actions?: ReactNode;
}

export function Header({ title, actions }: HeaderProps) {
  const pathname = usePathname();
  const { data: session } = useSession();
  const { isOpen, toggle } = useSidebar();
  const today = boutiqueDate.format(new Date());
  const showSettings =
    !title &&
    pathname !== "/settings" &&
    session?.user?.role === "ADMIN" &&
    !session.user.mustChangePassword;

  return (
    <header
      className={`sticky top-0 z-10 ${title ? "bg-herbier-canvas" : "border-b border-outline-variant bg-surface-container-lowest"}`}
    >
      <div className="flex min-h-16 items-center justify-between gap-2 px-4 py-2 sm:px-6 lg:gap-4 lg:py-3">
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={toggle}
            className="inline-grid size-11 shrink-0 place-items-center rounded-lg border bg-card text-primary hover:bg-muted lg:hidden"
            aria-label="Ouvrir le menu"
            aria-controls="admin-sidebar"
            aria-expanded={isOpen}
          >
            <Menu aria-hidden className="size-5" />
          </button>
          {title && (
            <div>
              <h1 className="font-heading text-xl leading-tight font-semibold text-primary sm:text-3xl">
                {title}
              </h1>
              <p
                className="text-xs text-muted-foreground first-letter:uppercase sm:text-sm"
                suppressHydrationWarning
              >
                {today}
              </p>
            </div>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-3">
          {!title && (
            <p
              className="hidden text-sm font-medium text-on-surface first-letter:uppercase md:block"
              suppressHydrationWarning
            >
              {today}
            </p>
          )}
          {actions}
          <NotificationBell />
          {showSettings && (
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
