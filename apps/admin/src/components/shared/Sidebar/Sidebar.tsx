"use client";

import { logout } from "@/services/account";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCurrentUser } from "@/lib/session";
import { homeFor } from "@/lib/home";
import { Bike, CalendarClock, MapPin, Truck, Wallet,
  LayoutDashboard,
  ScrollText,
  Flower2,
  Tag,
  Palette,
  Package,
  Settings,
  Scissors,
  Users,
  type LucideIcon,
  LogOut,
  X,
} from "lucide-react";
import { useSettingsNavigation } from "../Settings/SettingsNavigation";
import { useSidebar } from "./SidebarContext";

const NAV_ITEMS: { href: string; icon: LucideIcon; label: string; adminOnly?: boolean }[] = [
  { href: "/dashboard", icon: LayoutDashboard, label: "Tableau de bord" },
  { href: "/workshop", icon: Scissors, label: "Atelier" },
  { href: "/tour", icon: Bike, label: "Ma tournée" },
  { href: "/orders", icon: ScrollText, label: "Commandes" },
  { href: "/tours", icon: Truck, label: "Tournées", adminOnly: true },
  { href: "/cash", icon: Wallet, label: "Caisse des livreurs", adminOnly: true },
  { href: "/bouquets", icon: Flower2, label: "Bouquets" },
  { href: "/categories", icon: Tag, label: "Catégories" },
  { href: "/colors", icon: Palette, label: "Couleurs" },
  { href: "/inventory", icon: Package, label: "Produits" },
  { href: "/slots", icon: CalendarClock, label: "Créneaux", adminOnly: true },
  { href: "/zones", icon: MapPin, label: "Zones", adminOnly: true },
  { href: "/team", icon: Users, label: "Équipe", adminOnly: true },
  { href: "/settings", icon: Settings, label: "Réglages", adminOnly: true },
];

export function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const confirmLeave = useSettingsNavigation();
  const endSession = () => logout();
  const { data: user } = useCurrentUser();
  const { isOpen, close } = useSidebar();

  const initials =
    user?.name
      ?.split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2) ?? "AD";

  return (
    <>
      {/* Overlay — mobile only */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/40 z-30 lg:hidden"
          onClick={close}
          aria-hidden="true"
        />
      )}

      <aside
        id="admin-sidebar"
        className={`
          fixed top-0 left-0 h-full z-40
          w-4/5 max-w-xs lg:w-64
          bg-surface-container-lowest border-r border-outline-variant
          flex flex-col
          transition-transform duration-300 ease-in-out
          lg:visible lg:translate-x-0
          ${isOpen ? "visible translate-x-0" : "invisible -translate-x-full"}
        `}
      >
        {/* Logo + close button */}
        <div className="px-6 py-5 border-b border-outline-variant">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <img src="/logo.svg" alt="Boura" width={100} height={100} />
              <div>
                <p
                  className="text-sm font-bold text-primary leading-tight"
                  style={{ fontVariantCaps: "small-caps" }}
                >
                  Boura
                </p>
                <p
                  className="text-xs text-on-surface-variant"
                  style={{ fontVariantCaps: "small-caps" }}
                >
                  Portal admin
                </p>
              </div>
            </div>

            {/* Bouton X — mobile uniquement */}
            <button
              onClick={close}
              className="lg:hidden p-1.5 rounded-lg text-on-surface-variant hover:bg-surface-container transition-colors"
              aria-label="Fermer le menu"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Nav */}
        <nav aria-label="Navigation du backoffice" className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {NAV_ITEMS.filter((item) => (user && user.role !== "ADMIN"
            ? item.href === homeFor(user.role)
            : item.href !== "/tour" && (!item.adminOnly || user?.role === "ADMIN"))).map((item) => {
            const isActive =
              pathname === item.href || pathname.startsWith(item.href + "/");

            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                onClick={close}
                onNavigate={(event) => {
                  if (!isActive && confirmLeave?.(() => router.push(item.href))) event.preventDefault();
                }}
                className={`flex min-h-11 items-center gap-3 rounded-full px-3 py-2.5 text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-[var(--secondary-container)] text-primary"
                    : "text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
                }`}
              >
                <item.icon aria-hidden className="w-5 h-5 flex-shrink-0" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* User */}
        <div className="px-3 py-4 border-t border-outline-variant">
          <div className="flex items-center gap-3 px-3 py-2">
            <div className="w-9 h-9 bg-primary rounded-full flex items-center justify-center text-on-primary text-sm font-semibold flex-shrink-0">
              {initials}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-on-surface truncate">
                {user?.name ?? "Administrateur"}
              </p>
              <p className="text-xs text-on-surface-variant truncate">
                {user?.email}
              </p>
            </div>
            <button
              onClick={() => { if (!confirmLeave?.(endSession)) void endSession(); }}
              className="text-outline hover:text-on-surface transition-colors flex-shrink-0"
              title="Déconnexion"
            >
              <span
                className="material-symbols-outlined text-sm cursor-pointer"
                style={{ color: "var(--primary)" }}
              >
                <LogOut className="w-5 h-5" aria-label="logout" />
              </span>
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
