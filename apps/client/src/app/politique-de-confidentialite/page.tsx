import type { Metadata } from "next";
import Link from "next/link";
import { DataExportForm } from "./data-export-form";

export const metadata: Metadata = {
  title: "Politique de confidentialité",
  alternates: { canonical: "/politique-de-confidentialite" },
  description:
    "Découvrez comment Boura collecte, utilise et protège vos données personnelles conformément au RGPD.",
  robots: { index: true, follow: true },
};

const LAST_UPDATED = "24 décembre 2026";

const sections = [
  { id: "responsable", title: "1. Responsable du traitement" },
  { id: "donnees", title: "2. Données collectées" },
  { id: "finalites", title: "3. Finalités et base légale" },
  { id: "destinataires", title: "4. Destinataires" },
  { id: "conservation", title: "5. Durée de conservation" },
  { id: "securite", title: "6. Sécurité" },
  { id: "cookies", title: "7. Cookies" },
  { id: "droits", title: "8. Vos droits" },
  { id: "export", title: "9. Télécharger mes données" },
  { id: "contact", title: "10. Contact" },
];

export default function PolitiqueConfidentialitePage() {
  return (
    <div className="min-h-screen bg-linear-to-b from-gray-50 to-white">
      {/* Hero */}
      <div
        className="px-page py-14 text-center bg-brand-gradient"
      >
        <p className="text-white/70 text-sm mb-3">
          Dernière mise à jour : {LAST_UPDATED}
        </p>
        <h1
          className="text-4xl md:text-5xl font-bold text-white font-heading"
        >
          Politique de confidentialité
        </h1>
        <p className="mt-4 text-white/80 max-w-2xl mx-auto text-lg">
          Nous nous engageons à protéger vos données personnelles avec
          transparence et responsabilité.
        </p>
      </div>

      <div className="container mx-auto px-4 py-12 max-w-5xl">
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
          {/* Table des matières */}
          <aside className="lg:col-span-1">
            <div className="bg-white rounded-xl shadow-md p-6 sticky top-28">
              <h2
                className="text-sm font-bold uppercase tracking-wider mb-4 text-brand"
              >
                Sommaire
              </h2>
              <nav className="space-y-2">
                {sections.map((s) => (
                  <a
                    key={s.id}
                    href={`#${s.id}`}
                    className="block text-sm text-gray-600 hover:text-brand transition-colors py-0.5"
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
            <section id="responsable" className="bg-white rounded-xl shadow-md p-8 scroll-mt-28">
              <h2 className="text-xl font-bold text-gray-900 mb-4 font-heading">
                1. Responsable du traitement
              </h2>
              <p className="text-gray-700 leading-relaxed">
                Le responsable du traitement de vos données personnelles est :
              </p>
              <ul className="mt-3 space-y-1 text-gray-700">
                <li><span className="font-medium">Dénomination :</span> Boura</li>
                <li><span className="font-medium">Adresse :</span> Midoun Center, Midoun, Djerba, Tunisie</li>
                <li>
                  <span className="font-medium">Email :</span>{" "}
                  <a href="mailto:contact@boura.tn" className="text-brand hover:underline">
                    contact@boura.tn
                  </a>
                </li>
                <li>
                  <span className="font-medium">Téléphone :</span>{" "}
                  <a href="tel:+21627273760" className="text-brand hover:underline">
                    +216 27 273 760
                  </a>
                </li>
              </ul>
            </section>

            {/* Section 2 */}
            <section id="donnees" className="bg-white rounded-xl shadow-md p-8 scroll-mt-28">
              <h2 className="text-xl font-bold text-gray-900 mb-4 font-heading">
                2. Données collectées
              </h2>
              <p className="text-gray-700 leading-relaxed mb-4">
                Nous collectons uniquement les données nécessaires au traitement de vos commandes :
              </p>
              <ul className="space-y-2 text-gray-700">
                {[
                  ["Nom et prénom", "identification lors de la commande et de la livraison"],
                  ["Adresse e-mail", "suivi de la commande par e-mail"],
                  ["Numéro de téléphone", "contact en cas de besoin lié à votre commande"],
                  ["Adresse de livraison", "uniquement si vous choisissez la livraison à domicile"],
                  ["Date et heure de livraison souhaitées", "organisation de la livraison"],
                  ["Données du destinataire (commande cadeau)", "nom, adresse et téléphone du destinataire lorsque vous offrez un produit à un tiers"],
                  ["Paiement par mandat", "nom et pays de l’expéditeur et référence du mandat, pour encaisser le paiement"],
                  ["Remise et annulation", "nom de la personne qui réceptionne le bouquet, note en cas d’échec de livraison, motif d’annulation"],
                  ["Données de connexion", "adresse IP, type de navigateur, pages consultées — à des fins techniques et statistiques uniquement"],
                ].map(([champ, raison]) => (
                  <li key={champ} className="flex items-start gap-2">
                    <span className="mt-1.5 w-2 h-2 rounded-full bg-brand shrink-0" />
                    <span>
                      <span className="font-medium">{champ}</span> — {raison}.
                    </span>
                  </li>
                ))}
              </ul>
              <p className="mt-4 text-gray-600 text-sm">
                Nous ne collectons aucune donnée de carte bancaire. Les règlements s&rsquo;effectuent à la livraison (espèces), en boutique, par virement bancaire ou par mandat ; aucun numéro de carte n&rsquo;est saisi ni stocké sur ce site.
              </p>
            </section>

            {/* Section 3 */}
            <section id="finalites" className="bg-white rounded-xl shadow-md p-8 scroll-mt-28">
              <h2 className="text-xl font-bold text-gray-900 mb-4 font-heading">
                3. Finalités et base légale
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-gray-700 border-collapse">
                  <thead>
                    <tr className="border-b border-gray-200">
                      <th className="text-left py-3 pr-4 font-semibold text-gray-900">Finalité</th>
                      <th className="text-left py-3 font-semibold text-gray-900">Base légale</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {[
                      ["Traitement et préparation de votre commande", "Exécution du contrat (Art. 6(1)(b) RGPD)"],
                      ["Envoi des messages de suivi (e-mail ou WhatsApp)", "Exécution du contrat (Art. 6(1)(b) RGPD)"],
                      ["Contact en cas de problème lié à la commande", "Intérêt légitime (Art. 6(1)(f) RGPD)"],
                      ["Organisation de la livraison", "Exécution du contrat (Art. 6(1)(b) RGPD)"],
                    ].map(([finalite, base]) => (
                      <tr key={finalite}>
                        <td className="py-3 pr-4">{finalite}</td>
                        <td className="py-3 text-brand font-medium">{base}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Section 4 */}
            <section id="destinataires" className="bg-white rounded-xl shadow-md p-8 scroll-mt-28">
              <h2 className="text-xl font-bold text-gray-900 mb-4 font-heading">
                4. Destinataires
              </h2>
              <p className="text-gray-700 leading-relaxed">
                Vos données sont accessibles à notre équipe pour le traitement des commandes. Le livreur, qui peut être extérieur à la boutique, reçoit le nom, le téléphone et l’adresse nécessaires à la livraison. Nous ne vendons, ne louons et ne partageons jamais vos données personnelles avec des tiers à des fins commerciales.
              </p>
              <p className="mt-3 text-gray-700 leading-relaxed">
                Nous faisons appel aux sous-traitants techniques suivants, soumis à des obligations strictes de confidentialité :
              </p>
              <ul className="mt-3 space-y-2 text-gray-700">
                <li className="flex items-start gap-2">
                  <span className="mt-1.5 w-2 h-2 rounded-full bg-brand shrink-0" />
                  <span><span className="font-medium">Hébergeurs (Netlify, Railway, Supabase)</span> — site, application et stockage des données de commande.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="mt-1.5 w-2 h-2 rounded-full bg-brand shrink-0" />
                  <span><span className="font-medium">Service d&rsquo;envoi d&rsquo;e-mails (Resend)</span> — acheminement des e-mails de commande.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="mt-1.5 w-2 h-2 rounded-full bg-brand shrink-0" />
                  <span><span className="font-medium">WhatsApp</span> — si vous n’avez pas laissé d’e-mail, la boutique peut vous y écrire au sujet de votre commande.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="mt-1.5 w-2 h-2 rounded-full bg-brand shrink-0" />
                  <span><span className="font-medium">Google</span> — affichage de la carte de la boutique, à votre demande, et mesure d&rsquo;audience si vous l&rsquo;acceptez. Google traite ces données sous sa propre responsabilité.</span>
                </li>
              </ul>
            </section>

            {/* Section 5 */}
            <section id="conservation" className="bg-white rounded-xl shadow-md p-8 scroll-mt-28">
              <h2 className="text-xl font-bold text-gray-900 mb-4 font-heading">
                5. Durée de conservation
              </h2>
              <p className="text-gray-700 leading-relaxed">
                Vos données personnelles liées aux commandes sont conservées pendant <span className="font-semibold">3 ans</span> à compter de la date de votre dernière commande, conformément aux obligations légales comptables et commerciales.
              </p>
              <p className="mt-3 text-gray-700 leading-relaxed">
                Au-delà de cette période, vos données sont anonymisées ou supprimées de manière sécurisée. Certaines données sont effacées bien plus tôt, 90 jours après la fin de la commande : pour un cadeau, le nom, le téléphone et l’adresse de la personne qui reçoit et le mot sur la carte ; pour toute commande, le nom de la personne qui a réceptionné le bouquet, l’expéditeur et la référence d’un mandat, et le motif d’annulation. Lorsqu’une commande est remboursée, le motif inscrit sur le remboursement est conservé avec les pièces de caisse.
              </p>
            </section>

            {/* Section 6 — Sécurité */}
            <section id="securite" className="bg-white rounded-xl shadow-md p-8 scroll-mt-28">
              <h2 className="text-xl font-bold text-gray-900 mb-4 font-heading">
                6. Sécurité
              </h2>
              <p className="text-gray-700 leading-relaxed">
                Nous mettons en œuvre des mesures techniques et organisationnelles appropriées pour protéger vos données contre la perte, l&rsquo;accès non autorisé, la divulgation ou l&rsquo;altération :
              </p>
              <ul className="mt-3 space-y-2 text-gray-700">
                {[
                  "Connexion sécurisée HTTPS sur l'ensemble du site",
                  "Contrôle des accès aux données limité au personnel habilité",
                  "Lien de suivi personnel, fermé 90 jours après la fin de la commande (sauf remboursement en attente)",
                  "Aucune donnée de carte bancaire collectée ou stockée",
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <span className="mt-1.5 w-2 h-2 rounded-full bg-brand shrink-0" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </section>

            {/* Section 7 */}
            <section id="cookies" className="bg-white rounded-xl shadow-md p-8 scroll-mt-28">
              <h2 className="text-xl font-bold text-gray-900 mb-4 font-heading">
                7. Cookies et contenus de tiers
              </h2>
              <p className="text-gray-700 leading-relaxed">
                Notre site utilise des cookies et un stockage local <span className="font-semibold">strictement nécessaires</span> à son fonctionnement :
              </p>
              <ul className="mt-3 space-y-2 text-gray-700">
                <li className="flex items-start gap-2">
                  <span className="mt-1.5 w-2 h-2 rounded-full bg-brand shrink-0" />
                  <span><span className="font-medium">Panier</span> — mémorisation des articles ajoutés à votre panier (stockage local).</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="mt-1.5 w-2 h-2 rounded-full bg-brand shrink-0" />
                  <span><span className="font-medium">Session</span> — maintien de votre session lors de la navigation.</span>
                </li>
              </ul>
              <p className="mt-4 text-gray-700 leading-relaxed">
                <span className="font-semibold">Mesure d&rsquo;audience (facultative).</span> Si vous l&rsquo;acceptez dans le bandeau, nous utilisons Google Analytics pour mesurer la fréquentation du site. Ces cookies ne sont déposés qu&rsquo;avec votre accord, que vous pouvez retirer à tout moment avec « Gérer mes cookies », en bas de page.
              </p>
              <p className="mt-3 text-gray-700 leading-relaxed">
                <span className="font-semibold">Carte Google Maps (page Contact).</span> La carte n&rsquo;est pas chargée automatiquement. Lorsque vous cliquez sur « Afficher la carte », votre navigateur se connecte aux serveurs de Google, qui peuvent recevoir votre adresse IP et déposer leurs propres cookies, selon leur{" "}
                <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer" className="underline">politique de confidentialité</a>. Sans ce clic, aucune donnée n&rsquo;est transmise à Google. Vous pouvez aussi utiliser le lien « Ouvrir dans Google Maps », qui vous emmène sur le site de Google.
              </p>
              <p className="mt-4 text-gray-600 text-sm">
                Nous n&rsquo;utilisons aucun cookie publicitaire. Le consentement n&rsquo;est pas requis pour les cookies strictement nécessaires.
              </p>
            </section>

            {/* Section 8 */}
            <section id="droits" className="bg-white rounded-xl shadow-md p-8 scroll-mt-28">
              <h2 className="text-xl font-bold text-gray-900 mb-4 font-heading">
                8. Vos droits
              </h2>
              <p className="text-gray-700 leading-relaxed mb-4">
                Conformément à la <span className="font-medium">loi organique n° 2004-63 du 27 juillet 2004</span>, vous disposez des droits suivants sur vos données personnelles :
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {[
                  ["Droit d'accès", "Obtenir la confirmation que des données vous concernant sont traitées et en recevoir communication."],
                  ["Droit de rectification", "Corriger toute donnée inexacte ou incomplète vous concernant."],
                  ["Droit d'opposition", "Vous opposer, pour des motifs légitimes, au traitement de vos données personnelles."],
                  ["Droit de suppression", "Demander l'effacement de vos données dans les conditions prévues par la loi."],
                ].map(([titre, desc]) => (
                  <div
                    key={titre}
                    className="border border-gray-200 rounded-lg p-4 hover:border-brand transition-colors"
                  >
                    <h3 className="font-semibold text-brand mb-1">
                      {titre}
                    </h3>
                    <p className="text-sm text-gray-600">{desc}</p>
                  </div>
                ))}
              </div>
              <p className="mt-5 text-gray-700">
                Pour exercer ces droits, contactez-nous à{" "}
                <a href="mailto:contact@boura.tn" className="text-brand hover:underline font-medium">
                  contact@boura.tn
                </a>
                {". En cas de difficulté, vous pouvez saisir l'"}
                <span className="font-medium">Instance Nationale de Protection des Données à Caractère Personnel (INPDP)</span>
                {"."}
              </p>
            </section>

            {/* Section 9 — Export */}
            <section id="export" className="bg-white rounded-xl shadow-md p-8 scroll-mt-28">
              <h2 className="text-xl font-bold text-gray-900 mb-2 font-heading">
                9. Télécharger mes données
              </h2>
              <p className="text-gray-700 leading-relaxed mb-6">
                Exercez votre droit à la portabilité directement ici. Saisissez l&rsquo;adresse e-mail utilisée lors de vos commandes : nous vous y enverrons un lien sécurisé, valable 30 minutes, pour télécharger un fichier JSON contenant toutes vos données.
              </p>
              <DataExportForm />
            </section>

            {/* Section 10 */}
            <section id="contact" className="bg-white rounded-xl shadow-md p-8 scroll-mt-28">
              <h2 className="text-xl font-bold text-gray-900 mb-4 font-heading">
                10. Contact
              </h2>
              <p className="text-gray-700 leading-relaxed">
                Pour toute question relative à cette politique ou à vos données personnelles, contactez-nous :
              </p>
              <ul className="mt-3 space-y-2 text-gray-700">
                <li>
                  <span className="font-medium">Par e-mail :</span>{" "}
                  <a href="mailto:contact@boura.tn" className="text-brand hover:underline">
                    contact@boura.tn
                  </a>
                </li>
                <li>
                  <span className="font-medium">Par téléphone :</span>{" "}
                  <a href="tel:+21627273760" className="text-brand hover:underline">
                    +216 27 273 760
                  </a>
                </li>
              </ul>
              <div className="mt-6 pt-6 border-t border-gray-100">
                <p className="text-sm text-gray-500">
                  Cette politique de confidentialité peut être mise à jour. La version en vigueur est toujours disponible sur cette page avec sa date de dernière modification.
                </p>
                <p className="mt-2 text-sm text-gray-400">
                  Dernière mise à jour : {LAST_UPDATED}
                </p>
              </div>
            </section>

            {/* Retour */}
            <div className="text-center pb-4">
              <Link
                href="/"
                className="inline-flex items-center gap-2 text-brand hover:text-brand-dark font-medium transition-colors"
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
