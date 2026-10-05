"use client";

import Link from "next/link";
import { ShoppingCart, Search, Menu, X } from "lucide-react";
import { useEffect, useState } from "react";
import Image from 'next/image';
import { usePathname } from "next/navigation";
import { useCartCount } from "@/contexts/cart/use-cart";
import { ORDERING_ENABLED } from "@/lib/features";

export function Header() {
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const pathname = usePathname();
  const isHomePage = pathname === "/";
  const cartCount = useCartCount();
  
 useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 50);
    };

    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Empêcher le scroll quand le menu est ouvert
  useEffect(() => {
    if (isMobileMenuOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "unset";
    }
    return () => {
      document.body.style.overflow = "unset";
    };
  }, [isMobileMenuOpen]);

  const navLinks = [
    { href: "/", label: "Accueil" },
    { href: "/bouquets", label: "Bouquets" },
    { href: "/categories", label: "Catégories" },
    { href: "/contact", label: "Contact" },
    ...(ORDERING_ENABLED
      ? [{ href: "/order-verify", label: "Suivre ma commande" }]
      : []),
  ];

  return (
    <>
      <header
        className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 py-3 ${
          !isHomePage || isScrolled
            ? "bg-white/98 backdrop-blur-xl shadow-md"
            : "bg-transparent"
        }`}
      >
        <div className="container mx-auto px-4 md:px-6">
          <div className="flex items-center justify-between">
            {/* Logo */}
            <Link
              href="/"
              className={`text-2xl md:text-3xl font-bold transition-colors duration-300 ${
                !isHomePage || isScrolled ? "text-[#277475]" : "text-white"
              }`}
              style={{ fontFamily: "Playfair Display, serif" }}
              onClick={() => setIsMobileMenuOpen(false)}
            >
              <Image
                src="/logo.svg"
                alt="Boura"
                width={150}
                height={45}
                priority
              />
            </Link>

            {/* Desktop Navigation */}
            <nav className="hidden md:flex items-center gap-8">
              {navLinks.slice(1).map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`text-sm font-semibold uppercase tracking-wider transition-colors duration-300 ${
                    !isHomePage || isScrolled
                      ? "text-gray-900 hover:text-[#277475]"
                      : "text-white hover:text-[#e8b4b8]"
                  }`}
                >
                  {link.label}
                </Link>
              ))}
            </nav>

            {/* Actions */}
            <div className="flex items-center gap-2 md:gap-3">
              {/* Search */}
              <Link
                href="/bouquets"
                className={`w-11 h-11 rounded-full flex items-center justify-center transition-all duration-300 ${
                  !isHomePage || isScrolled
                    ? "bg-[#277475]/10 text-[#277475] hover:bg-[#277475]/20"
                    : "bg-white/20 text-white hover:bg-white/30 backdrop-blur-lg"
                }`}
                aria-label="Rechercher"
              >
                <Search className="w-5 h-5" />
              </Link>

              {/* Cart */}
              {ORDERING_ENABLED && (
              <Link
                href="/panier"
                className={`relative w-11 h-11 rounded-full flex items-center justify-center transition-all duration-300 ${
                  !isHomePage || isScrolled
                    ? "bg-[#277475]/10 text-[#277475] hover:bg-[#277475]/20"
                    : "bg-white/20 text-white hover:bg-white/30 backdrop-blur-lg"
                }`}
                aria-label="Panier"
              >
                <ShoppingCart className="w-5 h-5" />
                <span className="absolute -top-1 -right-1 bg-[#d4af37] text-white text-xs font-bold rounded-full min-w-[20px] h-5 px-1.5 flex items-center justify-center">
                  {cartCount}
                </span>
              </Link>
              )}

              {/* Hamburger - Mobile */}
              <button
                onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                className={`w-11 h-11 rounded-full flex md:hidden items-center justify-center transition-all duration-300 ${
                  !isHomePage || isScrolled
                    ? "bg-[#277475]/10 text-[#277475] hover:bg-[#277475]/20"
                    : "bg-white/20 text-white hover:bg-white/30 backdrop-blur-lg"
                }`}
                aria-label="Menu"
              >
                {isMobileMenuOpen ? (
                  <X className="w-5 h-5" />
                ) : (
                  <Menu className="w-5 h-5" />
                )}
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Mobile Menu Fullscreen */}
      <div
        className={`fixed inset-0 z-40 bg-white transform transition-transform duration-300 ease-in-out md:hidden ${
          isMobileMenuOpen ? "translate-x-0" : "translate-x-full"
        }`}
      >
        {/* Menu Content */}
        <div className="flex flex-col h-full pt-24 pb-8 px-6">
          {/* Navigation Links */}
          <nav className="flex-1 flex flex-col gap-2">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setIsMobileMenuOpen(false)}
                className="text-2xl font-bold text-[#277475] py-4 border-b border-gray-100 hover:text-[#1d4f2f] transition-colors"
                style={{ fontFamily: "Playfair Display, serif" }}
              >
                {link.label}
              </Link>
            ))}
          </nav>

          {/* Categories Quick Links */}
          <div className="py-6 border-t border-gray-200">
            <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-4">
              Catégories
            </h3>
            <div className="flex flex-wrap gap-2">
              {[
                { emoji: "🌹", label: "Mariage", slug: "mariage" },
                { emoji: "🎂", label: "Anniversaire", slug: "anniversaire" },
                {
                  emoji: "💝",
                  label: "Saint-Valentin",
                  slug: "saint-valentin",
                },
                {
                  emoji: "👩",
                  label: "Fête des Mères",
                  slug: "fete-des-meres",
                },
              ].map((cat) => (
                <Link
                  key={cat.slug}
                  href={`/bouquets?category=${cat.slug}`}
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-gray-100 rounded-full text-sm font-medium text-gray-700 hover:bg-[#277475] hover:text-white transition-colors"
                >
                  <span>{cat.emoji}</span>
                  <span>{cat.label}</span>
                </Link>
              ))}
            </div>
          </div>

          {/* Contact Info */}
          <div className="py-6 border-t border-gray-200">
            <p className="text-sm text-gray-600 mb-2">📧 contact@boura.tn</p>
            <p className="text-sm text-gray-600">📱 +216 27 273 760</p>
          </div>
        </div>
      </div>

      {/* Backdrop overlay */}
      {isMobileMenuOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-30 md:hidden"
          onClick={() => setIsMobileMenuOpen(false)}
        />
      )}
    </>
  );
}
