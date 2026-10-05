import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Livraison | Boura",
  description:
    "Zones, délais, créneaux et frais de livraison de fleurs et bouquets à Djerba — Boura.",
  robots: { index: true, follow: true },
};

const sections = [
  { id: "zones", title: "1. Zones desservies" },
  { id: "delais", title: "2. Délais et heure limite" },
  { id: "creneaux", title: "3. Créneaux disponibles" },
  { id: "frais", title: "4. Frais de livraison" },
  { id: "date-precise", title: "5. Livraison à date précise" },
  { id: "informations", title: "6. Informations nécessaires" },
  { id: "verification", title: "7. Vérification à la réception" },
  { id: "absence", title: "8. Absence du destinataire" },
  { id: "cadeaux", title: "9. Envois cadeaux" },
  { id: "indisponibilite", title: "10. Indisponibilité" },
];

function Bullet({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <li className="flex items-start gap-2">
      <span className="mt-1.5 w-2 h-2 rounded-full bg-[#277475] shrink-0" />
      <span>{children}</span>
    </li>
  );
}

export default function LivraisonPage() {
  return (
    <div className="min-h-screen bg-linear-to-b from-gray-50 to-white">
      {/* Hero */}
      <div
        className="pt-36 pb-16 px-6 text-center"
        style={{ background: "linear-gradient(135deg, #277475, #1d4f2f)" }}
      >
        <h1
          className="text-4xl md:text-5xl font-bold text-white"
          style={{ fontFamily: "Playfair Display, serif" }}
        >
          Livraison
        </h1>
        <p className="mt-4 text-white/80 max-w-2xl mx-auto text-lg">
          Boura livre vos fleurs, bouquets et compositions sur toute
          l&rsquo;île de Djerba.
        </p>
        <p className="mt-2 text-white/60 text-sm">
          {"Cette page fait partie intégrante de nos "}
          <Link href="/cgv" className="text-white/80 underline hover:text-white">
            Conditions Générales de Vente
          </Link>
          {"."}
        </p>
      </div>

      <div className="container mx-auto px-4 py-12 max-w-5xl">
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
          {/* Sommaire */}
          <aside className="lg:col-span-1">
            <div className="bg-white rounded-xl shadow-md p-6 sticky top-28">
              <h2
                className="text-sm font-bold uppercase tracking-wider mb-4"
                style={{ color: "#277475" }}
              >
                Sommaire
              </h2>
              <nav className="space-y-2">
                {sections.map((s) => (
                  <a
                    key={s.id}
                    href={`#${s.id}`}
                    className="block text-sm text-gray-600 hover:text-[#277475] transition-colors py-0.5"
                  >
                    {s.title}
                  </a>
                ))}
              </nav>
            </div>
          </aside>

          {/* Contenu */}
          <main className="lg:col-span-3 space-y-10">
            {/* Section 1 */}
            <section
              id="zones"
              className="bg-white rounded-xl shadow-md p-8 scroll-mt-28"
            >
              <h2
                className="text-xl font-bold text-gray-900 mb-4"
                style={{ fontFamily: "Playfair Display, serif" }}
              >
                1. Zones desservies
              </h2>
              <p className="text-gray-700 leading-relaxed">
                Nous livrons sur{" "}
                <span className="font-semibold">
                  l&rsquo;ensemble de l&rsquo;île de Djerba
                </span>{" "}
                : Houmt Souk, Midoun, Ajim, Aghir, Sidi Mahrez et leurs
                environs.
              </p>
              <p className="mt-3 text-sm text-gray-500">
                Les commandes à livrer en dehors de Djerba ne peuvent pas être
                honorées pour l&rsquo;instant.
              </p>
            </section>

            {/* Section 2 */}
            <section
              id="delais"
              className="bg-white rounded-xl shadow-md p-8 scroll-mt-28"
            >
              <h2
                className="text-xl font-bold text-gray-900 mb-4"
                style={{ fontFamily: "Playfair Display, serif" }}
              >
                2. Délais et heure limite
              </h2>
              <ul className="space-y-3 text-gray-700">
                <Bullet>
                  <span>
                    <span className="font-medium">
                      Livraison le jour même (J0)
                    </span>{" "}
                    — pour toute commande passée avant{" "}
                    <span className="font-semibold">14h00</span>.
                  </span>
                </Bullet>
                <Bullet>
                  <span>
                    <span className="font-medium">
                      Livraison le lendemain (J+1)
                    </span>{" "}
                    — pour toute commande passée après 14h00.
                  </span>
                </Bullet>
              </ul>
              <p className="mt-4 text-sm text-gray-500">
                Ces délais s&rsquo;entendent hors périodes de forte demande
                (Saint-Valentin, Fête des Mères, Aïd…). Nous vous recommandons
                de commander à l&rsquo;avance lors de ces occasions.
              </p>
            </section>

            {/* Section 3 */}
            <section
              id="creneaux"
              className="bg-white rounded-xl shadow-md p-8 scroll-mt-28"
            >
              <h2
                className="text-xl font-bold text-gray-900 mb-4"
                style={{ fontFamily: "Playfair Display, serif" }}
              >
                3. Créneaux disponibles
              </h2>
              <p className="text-gray-500 text-sm italic">
                [À compléter — ex. : matin (9h–12h), après-midi (14h–18h),
                soirée (18h–21h)]
              </p>
            </section>

            {/* Section 4 */}
            <section
              id="frais"
              className="bg-white rounded-xl shadow-md p-8 scroll-mt-28"
            >
              <h2
                className="text-xl font-bold text-gray-900 mb-4"
                style={{ fontFamily: "Playfair Display, serif" }}
              >
                4. Frais de livraison
              </h2>
              <p className="text-gray-700 leading-relaxed mb-4">
                Les frais varient selon la zone de livraison et sont affichés
                avant la validation de votre commande.
              </p>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-gray-700 border-collapse">
                  <thead>
                    <tr className="border-b border-gray-200">
                      <th className="text-left py-3 pr-4 font-semibold text-gray-900">
                        Zone
                      </th>
                      <th className="text-left py-3 font-semibold text-gray-900">
                        Frais de livraison
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {[
                      ["Midoun et environs", "[À compléter] TND"],
                      ["Houmt Souk", "[À compléter] TND"],
                      ["Ajim / Aghir / Sidi Mahrez", "[À compléter] TND"],
                    ].map(([zone, tarif]) => (
                      <tr key={zone}>
                        <td className="py-3 pr-4">{zone}</td>
                        <td
                          className="py-3 font-medium"
                          style={{ color: "#277475" }}
                        >
                          {tarif}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="mt-4 text-sm text-gray-500 italic">
                [Livraison offerte à partir de X TND — à compléter si applicable]
              </p>
            </section>

            {/* Section 5 */}
            <section
              id="date-precise"
              className="bg-white rounded-xl shadow-md p-8 scroll-mt-28"
            >
              <h2
                className="text-xl font-bold text-gray-900 mb-4"
                style={{ fontFamily: "Playfair Display, serif" }}
              >
                5. Livraison à une date précise
              </h2>
              <p className="text-gray-700 leading-relaxed">
                Pour les occasions (anniversaire, mariage, Saint-Valentin, Fête
                des Mères, Aïd…), vous pouvez{" "}
                <span className="font-medium">
                  choisir la date de livraison souhaitée
                </span>{" "}
                lors de la commande. Nous vous recommandons de commander à
                l&rsquo;avance lors des périodes de forte demande afin de
                garantir la disponibilité des fleurs et le créneau choisi.
              </p>
            </section>

            {/* Section 6 */}
            <section
              id="informations"
              className="bg-white rounded-xl shadow-md p-8 scroll-mt-28"
            >
              <h2
                className="text-xl font-bold text-gray-900 mb-4"
                style={{ fontFamily: "Playfair Display, serif" }}
              >
                6. Informations nécessaires à la livraison
              </h2>
              <p className="text-gray-700 leading-relaxed mb-4">
                Pour une livraison réussie, merci de fournir lors de la
                commande :
              </p>
              <ul className="space-y-2 text-gray-700">
                <Bullet>
                  <span>
                    L&rsquo;
                    <span className="font-medium">adresse exacte</span> du
                    destinataire (quartier, repère, étage le cas échéant)
                  </span>
                </Bullet>
                <Bullet>
                  Le <span className="font-medium">nom</span> du destinataire
                </Bullet>
                <Bullet>
                  Un{" "}
                  <span className="font-medium">numéro de téléphone joignable</span>{" "}
                  (le vôtre et/ou celui du destinataire)
                </Bullet>
              </ul>
              <p className="mt-4 text-sm text-gray-500">
                Le Vendeur ne saurait être tenu responsable d&rsquo;un retard
                ou d&rsquo;un échec de livraison dû à des informations
                incomplètes ou erronées.
              </p>
            </section>

            {/* Section 7 */}
            <section
              id="verification"
              className="bg-white rounded-xl shadow-md p-8 scroll-mt-28"
            >
              <h2
                className="text-xl font-bold text-gray-900 mb-4"
                style={{ fontFamily: "Playfair Display, serif" }}
              >
                7. Vérification à la réception
              </h2>
              <p className="text-gray-700 leading-relaxed">
                À la remise du bouquet, le destinataire est invité à{" "}
                <span className="font-medium">
                  vérifier la fraîcheur et la conformité du produit en présence
                  du livreur
                </span>
                {". Tout défaut visible doit être signalé immédiatement, puis confirmé sous 24 à 48 heures à "}
                <a
                  href="mailto:contact@boura.tn"
                  className="text-[#277475] hover:underline"
                >
                  contact@boura.tn
                </a>
                {" avec des photographies (voir la "}
                <Link href="/cgv#art-9" className="text-[#277475] hover:underline">
                  garantie de fraîcheur dans nos CGV
                </Link>
                {")."}
              </p>
            </section>

            {/* Section 8 */}
            <section
              id="absence"
              className="bg-white rounded-xl shadow-md p-8 scroll-mt-28"
            >
              <h2
                className="text-xl font-bold text-gray-900 mb-4"
                style={{ fontFamily: "Playfair Display, serif" }}
              >
                8. Absence du destinataire
              </h2>
              <p className="text-gray-700 leading-relaxed">
                En cas d&rsquo;absence lors de la livraison, notre livreur
                tente de joindre le destinataire par téléphone. Si la livraison
                ne peut pas être effectuée, une{" "}
                <span className="font-medium">
                  seconde présentation peut être organisée
                </span>
                {", avec des frais supplémentaires à la charge du Client."}
              </p>
            </section>

            {/* Section 9 */}
            <section
              id="cadeaux"
              className="bg-white rounded-xl shadow-md p-8 scroll-mt-28"
            >
              <h2
                className="text-xl font-bold text-gray-900 mb-4"
                style={{ fontFamily: "Playfair Display, serif" }}
              >
                9. Envois cadeaux et discrétion
              </h2>
              <p className="text-gray-700 leading-relaxed">
                Pour les commandes destinées à offrir,{" "}
                <span className="font-medium">
                  aucune information de prix n&rsquo;est jointe
                </span>{" "}
                au bouquet. Vous pouvez ajouter un{" "}
                <span className="font-medium">message personnalisé</span> (carte)
                lors de la commande.
              </p>
            </section>

            {/* Section 10 */}
            <section
              id="indisponibilite"
              className="bg-white rounded-xl shadow-md p-8 scroll-mt-28"
            >
              <h2
                className="text-xl font-bold text-gray-900 mb-4"
                style={{ fontFamily: "Playfair Display, serif" }}
              >
                10. Indisponibilité d&rsquo;une variété
              </h2>
              <p className="text-gray-700 leading-relaxed">
                Les fleurs étant des produits naturels et saisonniers, une
                variété peut être momentanément indisponible. Dans ce cas, nous
                vous proposons une{" "}
                <span className="font-medium">
                  substitution par une fleur de valeur et de style équivalents
                </span>
                {", ou le "}
                <span className="font-medium">remboursement intégral</span>
                {", conformément à l'"}
                <Link href="/cgv#art-10" className="text-[#277475] hover:underline">
                  Article 10 de nos CGV
                </Link>
                {"."}
              </p>
            </section>

            <div className="text-center pb-4">
              <Link
                href="/"
                className="inline-flex items-center gap-2 text-[#277475] hover:text-[#1d4f2f] font-medium transition-colors"
              >
                ← Retour à l&rsquo;accueil
              </Link>
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}
