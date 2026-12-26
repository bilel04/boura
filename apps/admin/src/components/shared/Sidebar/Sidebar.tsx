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
import { Button } from "@/components/ui/button";
import { ROLE_LABELS } from "@/lib/enums";
import { useSettingsNavigation } from "../Settings/SettingsNavigation";
import { useSidebar } from "./SidebarContext";

type NavItem = { href: string; icon: LucideIcon; label: string; adminOnly?: boolean };

const NAV_GROUPS: { title: string; items: NavItem[] }[] = [
  {
    title: "Quotidien",
    items: [
      { href: "/dashboard", icon: LayoutDashboard, label: "Tableau de bord" },
      { href: "/orders", icon: ScrollText, label: "Commandes" },
      { href: "/workshop", icon: Scissors, label: "Atelier" },
      { href: "/tour", icon: Bike, label: "Ma tournée" },
      { href: "/tours", icon: Truck, label: "Tournées", adminOnly: true },
      { href: "/cash", icon: Wallet, label: "Caisse des livreurs", adminOnly: true },
    ],
  },
  {
    title: "Catalogue",
    items: [
      { href: "/bouquets", icon: Flower2, label: "Bouquets" },
      { href: "/categories", icon: Tag, label: "Catégories" },
      { href: "/colors", icon: Palette, label: "Couleurs" },
      { href: "/inventory", icon: Package, label: "Produits" },
    ],
  },
  {
    title: "Gestion",
    items: [
      { href: "/slots", icon: CalendarClock, label: "Créneaux", adminOnly: true },
      { href: "/zones", icon: MapPin, label: "Zones", adminOnly: true },
      { href: "/team", icon: Users, label: "Équipe", adminOnly: true },
      { href: "/settings", icon: Settings, label: "Réglages", adminOnly: true },
    ],
  },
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

  // La fleuriste et le livreur n'ont qu'un écran : une entrée seule, sans titre de groupe
  const single = user && user.role !== "ADMIN" ? homeFor(user.role) : null;
  const groups = NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => (single
      ? item.href === single
      : item.href !== "/tour" && (!item.adminOnly || user?.role === "ADMIN"))),
  })).filter((group) => group.items.length > 0);

  function link(item: NavItem) {
    const isActive = pathname === item.href || pathname.startsWith(item.href + "/");
    return (
      <Link
        key={item.href}
        href={item.href}
        aria-current={isActive ? "page" : undefined}
        onClick={close}
        onNavigate={(event) => {
          if (!isActive && confirmLeave?.(() => router.push(item.href))) event.preventDefault();
        }}
        className={`flex min-h-11 items-center gap-3 rounded-full px-3 text-sm font-medium transition-colors ${
          isActive
            ? "bg-[var(--secondary-container)] text-primary"
            : "text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
        }`}
      >
        <item.icon aria-hidden className="w-5 h-5 flex-shrink-0" />
        {item.label}
      </Link>
    );
  }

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
        {/* Logo et fermeture */}
        <div className="flex items-center justify-between gap-2 px-5 py-2.5 border-b border-outline-variant">
          <div className="flex items-center gap-3">
            <img src="/logo.svg" alt="" width={56} height={56} className="-my-1 -ml-2" />
            <p className="leading-tight text-primary">
              <span className="block font-heading text-xl font-semibold">Boura</span>
              <span className="block text-xs tracking-widest text-on-surface-variant uppercase">by Cha</span>
            </p>
          </div>

          {/* Bouton X — mobile uniquement */}
          <Button type="button" variant="outline" size="icon" onClick={close} className="size-11 shrink-0 lg:hidden" aria-label="Fermer le menu">
            <X aria-hidden className="size-5" />
          </Button>
        </div>

        {/* Nav */}
        <nav aria-label="Navigation du backoffice" className="flex-1 px-3 py-2 overflow-y-auto">
          {single
            ? groups.flatMap((group) => group.items).map(link)
            : groups.map((group) => (
              <div key={group.title} role="group" aria-labelledby={`nav-${group.title}`}>
                <p id={`nav-${group.title}`} className="px-3 pt-1.5 text-xs leading-5 font-semibold tracking-wider text-on-surface-variant uppercase">
                  {group.title}
                </p>
                {group.items.map(link)}
              </div>
            ))}
        </nav>

        {/* User */}
        <div className="flex items-center gap-3 border-t border-outline-variant px-5 py-2.5">
          <div aria-hidden className="w-9 h-9 bg-primary rounded-full flex items-center justify-center text-primary-foreground text-sm font-semibold flex-shrink-0">
            {initials}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-on-surface truncate">
              {user?.name ?? "Administrateur"}
            </p>
            {user && <p className="text-xs text-on-surface-variant truncate">{ROLE_LABELS[user.role]}</p>}
          </div>
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={() => { if (!confirmLeave?.(endSession)) void endSession(); }}
            className="size-11 shrink-0"
            aria-label="Déconnexion"
            title="Déconnexion"
          >
            <LogOut aria-hidden className="size-5" />
          </Button>
        </div>
      </aside>
    </>
  );
}
