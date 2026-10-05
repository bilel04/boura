import { Facebook, Instagram, Mail, Phone, Pin } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { ManageCookiesButton } from "@/components/cookies/manage-cookies-button";
export function Footer() {
  return (
    <footer
      className="text-white py-12 px-6"
      style={{
        background: "linear-gradient(135deg, #277475, #1d4f2f)",
      }}
    >
      <div className="container mx-auto">
        {/* Footer Content Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-8">
          {/* Section 1: About */}
          <div>
            <h3
              className="text-xl font-bold mb-4"
              style={{
                fontFamily: "Playfair Display, serif",
                color: "#d4af37", // Or
              }}
            >
              <Image src="/logo.svg" alt="FleurArt" width={180} height={54} />
            </h3>
            <p className="text-white/85 text-sm leading-relaxed mb-4">
              L&rsquo;art floral à portée de main. Livraison de bouquets frais
              partout en Tunisie.
            </p>
            {/* Social Links */}
            <div className="flex gap-3">
              <a
                href="https://www.instagram.com/boura_by_cha"
                target="_blank"
                rel="noopener noreferrer"
                className="w-11 h-11 rounded-full bg-white/15 hover:bg-[#d4af37] flex items-center justify-center transition-all duration-300 hover:-translate-y-1"
                aria-label="Instagram"
              >
                <Instagram className="text-white" size={20} />
              </a>

              <a
                href="https://www.facebook.com/EntretienJardinVentePlanteDecor"
                target="_blank"
                rel="noopener noreferrer"
                className="w-11 h-11 rounded-full bg-white/15 hover:bg-[#d4af37] flex items-center justify-center transition-all duration-300 hover:-translate-y-1"
                aria-label="Facebook"
              >
                <Facebook className="text-white" size={20} />
              </a>
            </div>
          </div>

          {/* Section 2: Navigation */}
          <div>
            <h3 className="text-lg font-bold mb-4" style={{ color: "#d4af37" }}>
              Navigation
            </h3>
            <ul className="space-y-2">
              <li>
                <Link
                  href="/bouquets"
                  className="text-white/85 hover:text-white text-sm transition-colors"
                >
                  Nos Bouquets
                </Link>
              </li>
              <li>
                <Link
                  href="/categories"
                  className="text-white/85 hover:text-white text-sm transition-colors"
                >
                  Catégories
                </Link>
              </li>
              <li>
                <Link
                  href="/about"
                  className="text-white/85 hover:text-white text-sm transition-colors"
                >
                  À Propos
                </Link>
              </li>
              <li>
                <Link
                  href="/contact"
                  className="text-white/85 hover:text-white text-sm transition-colors"
                >
                  Contact
                </Link>
              </li>
              <li>
                <Link
                  href="/order-verify"
                  className="text-white/85 hover:text-white text-sm transition-colors"
                >
                  Suivre ma commande
                </Link>
              </li>
              <li>
                <Link
                  href="/cgv"
                  className="text-white/85 hover:text-white text-sm transition-colors"
                >
                  CGV
                </Link>
              </li>
              <li>
                <Link
                  href="/livraison"
                  className="text-white/85 hover:text-white text-sm transition-colors"
                >
                  Livraison
                </Link>
              </li>
              <li>
                <Link
                  href="/politique-de-confidentialite"
                  className="text-white/85 hover:text-white text-sm transition-colors"
                >
                  Politique de confidentialité
                </Link>
              </li>
              <ManageCookiesButton />
            </ul>
          </div>

          {/* Section 3: Contact */}
          <div>
            <h3 className="text-lg font-bold mb-4" style={{ color: "#d4af37" }}>
              Contact
            </h3>
            <ul className="space-y-2 text-sm">
              <li className="flex items-start gap-2 text-white/85">
                <span>
                  <Mail className="text-white" size={16} />
                </span>
                <a
                  href="mailto:contact@boura.tn"
                  className="hover:text-white transition-colors"
                >
                  contact@boura.tn
                </a>
              </li>
              <li className="flex items-start gap-2 text-white/85">
                <span>
                  <Phone className="text-white" size={16} />
                </span>
                <a
                  href="tel:+21627273760"
                  className="hover:text-white transition-colors"
                >
                  +216 27 273 760
                </a>
              </li>
              <li className="flex items-start gap-2 text-white/85">
                <span>
                  <Pin className="text-white" size={16} />
                </span>
                <span>Tunisie</span>
              </li>
            </ul>
          </div>
        </div>

        {/* Footer Bottom */}
        <div className="pt-6 border-t border-white/20 text-center">
          <p className="text-white/70 text-sm">
            &copy; {new Date().getFullYear()} Boura. Fait avec 💚 en Tunisie
          </p>
        </div>
      </div>
    </footer>
  );
}
