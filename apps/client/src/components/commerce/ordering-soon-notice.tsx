import { contactHref, SITE, whatsappHref } from "@/lib/site";
import { Clock, Instagram, Mail, MessageCircle, Phone } from "lucide-react";
import Link from "next/link";

const ACTION_CLASS =
  "inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full text-sm font-semibold transition-colors duration-200";

/**
 * Shown where the purchase button would be while online ordering is closed.
 * With a bouquet name, the contact channels are pre-filled with it.
 */
export function OrderingSoonNotice({ bouquetName }: { bouquetName?: string }) {
  const message = bouquetName
    ? `Bonjour, je souhaite commander le bouquet « ${bouquetName} ».`
    : "Bonjour, je souhaite commander un bouquet.";

  return (
    <div className="rounded-2xl border border-[#277475]/20 bg-[#277475]/5 p-6">
      <p className="flex items-center gap-2 text-lg font-semibold text-[#277475]">
        <Clock className="w-5 h-5" />
        Commande en ligne bientôt disponible
      </p>
      <p className="mt-2 text-gray-700">
        {bouquetName
          ? "En attendant, commandez ce bouquet directement auprès de nous."
          : "En attendant, commandez directement auprès de nous."}
      </p>

      <div className="mt-5 flex flex-wrap gap-3">
        <a
          href={SITE.phoneHref}
          className={`${ACTION_CLASS} bg-[#277475] text-white hover:bg-[#1d4f2f]`}
        >
          <Phone className="w-4 h-4" />
          Appeler le {SITE.phone}
        </a>
        <a
          href={whatsappHref(message)}
          target="_blank"
          rel="noopener noreferrer"
          className={`${ACTION_CLASS} border border-[#277475] text-[#277475] hover:bg-[#277475] hover:text-white`}
        >
          <MessageCircle className="w-4 h-4" />
          WhatsApp
        </a>
        <Link
          href={contactHref(bouquetName)}
          className={`${ACTION_CLASS} border border-[#277475] text-[#277475] hover:bg-[#277475] hover:text-white`}
        >
          <Mail className="w-4 h-4" />
          Nous écrire
        </Link>
        <a
          href={SITE.instagram}
          target="_blank"
          rel="noopener noreferrer"
          className={`${ACTION_CLASS} border border-[#277475] text-[#277475] hover:bg-[#277475] hover:text-white`}
        >
          <Instagram className="w-4 h-4" />
          Instagram
        </a>
      </div>
    </div>
  );
}
