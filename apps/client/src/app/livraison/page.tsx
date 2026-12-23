import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { fetchDeliveryZones, fetchWeekSlots } from "@/lib/api/server";
import { formatPrice } from "@/lib/format";
import { LegalPage, LegalSection } from "@/components/ui/legal-page";

export const metadata: Metadata = {
  title: "Livraison",
  alternates: { canonical: "/livraison" },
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
      <span className="mt-1.5 w-2 h-2 rounded-full bg-brand shrink-0" />
      <span>{children}</span>
    </li>
  );
}

const DAYS = ["Dimanche", "Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi"];

/** Les heures d'ouverture par jour, lundi d'abord. */
function weekHours(slots: Awaited<ReturnType<typeof fetchWeekSlots>>) {
  return [1, 2, 3, 4, 5, 6, 0].flatMap((weekday) => {
    const hours = slots
      .filter((slot) => slot.weekday === weekday && slot.allowsDelivery)
      .map((slot) => `${slot.startTime} – ${slot.endTime}`);
    return hours.length ? [{ day: DAYS[weekday], hours: hours.join(", ") }] : [];
  });
}

export default async function LivraisonPage() {
  // Rendu à chaque visite : créneaux et tarifs viennent de l'admin
  await connection();
  const [zones, slots] = await Promise.all([
    fetchDeliveryZones().catch(() => []),
    fetchWeekSlots().catch(() => []),
  ]);
  const week = weekHours(slots);

  return (
    <LegalPage
      title="Livraison"
      lead="Boura livre vos fleurs, bouquets et compositions sur toute l&rsquo;île de Djerba."
      toc={sections}
      note={
        <p className="mt-2 text-white/60 text-sm">
          {"Cette page fait partie intégrante de nos "}
          <Link href="/cgv" className="text-white/80 underline hover:text-white">
            Conditions Générales de Vente
          </Link>
          {"."}
        </p>
      }
    >
      {/* Section 1 */}
      <LegalSection id="zones" title="1. Zones desservies">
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
      </LegalSection>

      {/* Section 2 */}
      <LegalSection id="delais" title="2. Délais et heure limite">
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
      </LegalSection>

      {/* Section 3 */}
      <LegalSection id="creneaux" title="3. Créneaux disponibles">
        {week.length ? (
          <ul className="space-y-2 text-gray-700">
            {week.map(({ day, hours }) => (
              <Bullet key={day}>
                <span>
                  <span className="font-medium">{day}</span> : {hours}
                </span>
              </Bullet>
            ))}
          </ul>
        ) : (
          <p className="text-gray-700">Les créneaux disponibles sont affichés au moment de la commande.</p>
        )}
      </LegalSection>

      {/* Section 4 */}
      <LegalSection id="frais" title="4. Frais de livraison">
        <p className="text-gray-700 leading-relaxed mb-4">
          Les frais varient selon la zone de livraison et sont affichés
          avant la validation de votre commande.
        </p>
        {zones.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-gray-700 border-collapse">
              <thead>
                <tr className="border-b border-gray-200">
                  <th className="text-left py-3 pr-4 font-semibold text-gray-900">Zone</th>
                  <th className="text-left py-3 font-semibold text-gray-900">Frais de livraison</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {zones.map((zone) => (
                  <tr key={zone.id}>
                    <td className="py-3 pr-4">{zone.name}</td>
                    <td className="py-3 font-medium text-brand">{formatPrice(zone.price)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </LegalSection>

      {/* Section 5 */}
      <LegalSection id="date-precise" title="5. Livraison à une date précise">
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
      </LegalSection>

      {/* Section 6 */}
      <LegalSection id="informations" title="6. Informations nécessaires à la livraison">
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
      </LegalSection>

      {/* Section 7 */}
      <LegalSection id="verification" title="7. Vérification à la réception">
        <p className="text-gray-700 leading-relaxed">
          À la remise du bouquet, le destinataire est invité à{" "}
          <span className="font-medium">
            vérifier la fraîcheur et la conformité du produit en présence
            du livreur
          </span>
          {". Tout défaut visible doit être signalé immédiatement, puis confirmé sous 24 à 48 heures à "}
          <a
            href="mailto:contact@boura.tn"
            className="text-brand hover:underline"
          >
            contact@boura.tn
          </a>
          {" avec des photographies (voir la "}
          <Link href="/cgv#art-9" className="text-brand hover:underline">
            garantie de fraîcheur dans nos CGV
          </Link>
          {")."}
        </p>
      </LegalSection>

      {/* Section 8 */}
      <LegalSection id="absence" title="8. Absence du destinataire">
        <p className="text-gray-700 leading-relaxed">
          En cas d&rsquo;absence lors de la livraison, notre livreur
          tente de joindre le destinataire par téléphone. Si la livraison
          ne peut pas être effectuée, une{" "}
          <span className="font-medium">
            seconde présentation peut être organisée
          </span>
          {", avec des frais supplémentaires à la charge du Client."}
        </p>
      </LegalSection>

      {/* Section 9 */}
      <LegalSection id="cadeaux" title="9. Envois cadeaux et discrétion">
        <p className="text-gray-700 leading-relaxed">
          Pour les commandes destinées à offrir,{" "}
          <span className="font-medium">
            aucune information de prix n&rsquo;est jointe
          </span>{" "}
          au bouquet. Vous pouvez ajouter un{" "}
          <span className="font-medium">message personnalisé</span> (carte)
          lors de la commande.
        </p>
      </LegalSection>

      {/* Section 10 */}
      <LegalSection id="indisponibilite" title="10. Indisponibilité d&rsquo;une variété">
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
          <Link href="/cgv#art-10" className="text-brand hover:underline">
            Article 10 de nos CGV
          </Link>
          {"."}
        </p>
      </LegalSection>

      <div className="text-center pb-4">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-brand hover:text-brand-dark font-medium transition-colors"
        >
          ← Retour à l&rsquo;accueil
        </Link>
      </div>
    </LegalPage>
  );
}
