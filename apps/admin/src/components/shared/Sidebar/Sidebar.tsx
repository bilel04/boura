"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import {
  LayoutDashboard,
  ScrollText,
  Flower2,
  Tag,
  Package,
  type LucideIcon,
  LogOut,
} from "lucide-react";

const NAV_ITEMS: { href: string; icon: LucideIcon; label: string }[] = [
  { href: "/dashboard", icon: LayoutDashboard, label: "Tableau de bord" },
  { href: "/orders", icon: ScrollText, label: "Commandes" },
  { href: "/bouquets", icon: Flower2, label: "Bouquets" },
  { href: "/categories", icon: Tag, label: "Catégories" },
  { href: "/products", icon: Package, label: "Produits" },
];

export function Sidebar() {
  const pathname = usePathname();
  const { data: session } = useSession();

  const initials =
    session?.user?.name
      ?.split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2) ?? "AD";

  return (
    <aside className="fixed top-0 left-0 h-full w-64 bg-surface-container-lowest border-r border-outline-variant flex flex-col z-20">
      {/* Logo */}
      <div className="px-6 py-5 border-b border-outline-variant">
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
      </div>

      {/* Nav */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const isActive =
            pathname === item.href || pathname.startsWith(item.href + "/");

          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                isActive
                  ? "bg-primary-container text-on-primary-container"
                  : "text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
              }`}
            >
              <item.icon className="w-5 h-5 flex-shrink-0" />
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
              {session?.user?.name ?? "Administrateur"}
            </p>
            <p className="text-xs text-on-surface-variant truncate">
              {session?.user?.email}
            </p>
          </div>
          <button
            onClick={() => signOut({ callbackUrl: `${process.env.NEXT_PUBLIC_APP_URL}/login` })}
            className="text-outline hover:text-on-surface transition-colors flex-shrink-0"
            title="Déconnexion"
          >
            <span
              className="material-symbols-outlined text-sm cursor-pointer"
              style={{ color: "var(--primary)" }}
            >
              <LogOut className="w-5 h-5" aria-label="logout"></LogOut>
            </span>
          </button>
        </div>
      </div>
    </aside>
  );
}
