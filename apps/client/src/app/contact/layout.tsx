import { pageMetadata } from "@/lib/seo";

// La page est un composant navigateur : ses métadonnées sont posées ici
export const metadata = pageMetadata({
  title: "Contacter votre fleuriste à Djerba",
  description:
    "Contacter Boura, fleuriste à Djerba : téléphone, WhatsApp, adresse et formulaire.",
  path: "/contact",
});

export default function ContactLayout({ children }: { children: React.ReactNode }) {
  return children;
}
