import Link from "next/link";
import { Cookie, Download } from "lucide-react";
import { CookieChoices } from "@/components/cookies/cookie-choices";
import { keepEmail } from "@/lib/keep-email";
import { LegalPage, LegalSection } from "@/components/ui/legal-page";
import { ShopContact } from "@/components/ui/shop-contact";
import { pageMetadata } from "@/lib/seo";
import { DataExportForm } from "./data-export-form";

export const metadata = pageMetadata({
  title: "Politique de confidentialité",
  path: "/politique-de-confidentialite",
  description:
    "Découvrez comment Boura collecte, utilise et protège vos données personnelles conformément au RGPD.",
});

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

const PURPOSES = [
  ["Traitement et préparation de votre commande", "Exécution du contrat (Art. 6(1)(b) RGPD)"],
  ["Envoi des messages de suivi (e-mail ou WhatsApp)", "Exécution du contrat (Art. 6(1)(b) RGPD)"],
  ["Contact en cas de problème lié à la commande", "Intérêt légitime (Art. 6(1)(f) RGPD)"],
  ["Organisation de la livraison", "Exécution du contrat (Art. 6(1)(b) RGPD)"],
];

export default function PolitiqueConfidentialitePage() {
  return (
    <LegalPage
      title="Politique de confidentialité"
      eyebrow={`Dernière mise à jour : ${LAST_UPDATED}`}
      lead="Nous nous engageons à protéger vos données personnelles avec transparence et responsabilité."
      toc={sections}
      shortcuts={[
        { id: "export", icon: <Download aria-hidden className="size-5" />, title: "Mes données", text: "Recevoir une copie" },
        { action: "cookies", icon: <Cookie aria-hidden className="size-5" />, title: "Mes cookies", text: "Gérer mes choix" },
      ]}
    >
            {/* Section 1 */}
            <LegalSection id="responsable" title="1. Responsable du traitement">
              <p className="text-gray-700 leading-relaxed">
                Le responsable du traitement de vos données personnelles est :
              </p>
              <ul className="mt-3 space-y-1 text-gray-700">
                <li><span className="font-medium">Dénomination :</span> Boura</li>
                <li><span className="font-medium">Adresse :</span> Midoun Center, Midoun, Djerba, Tunisie</li>
                <li>
                  <span className="font-medium">Email :</span>{" "}
                  <ShopContact type="email" />
                </li>
                <li>
                  <span className="font-medium">Téléphone :</span>{" "}
                  <ShopContact type="phone" />
                </li>
              </ul>
            </LegalSection>

            {/* Section 2 */}
            <LegalSection id="donnees" title="2. Données collectées">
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
                      <span className="font-medium">{keepEmail(champ)}</span> — {keepEmail(raison)}.
                    </span>
                  </li>
                ))}
              </ul>
              <p className="mt-4 text-gray-600 text-sm">
                Nous ne collectons aucune donnée de carte bancaire. Les règlements s&rsquo;effectuent à la livraison (espèces), en boutique, par virement bancaire ou par mandat ; aucun numéro de carte n&rsquo;est saisi ni stocké sur ce site.
              </p>
            </LegalSection>

            {/* Section 3 */}
            <LegalSection id="finalites" title="3. Finalités et base légale">
              <dl className="divide-y divide-border text-sm sm:hidden">
                {PURPOSES.map(([finalite, base]) => (
                  <div key={finalite} className="space-y-1 py-3">
                    <dt className="text-subtle">Finalité</dt>
                    <dd className="font-medium">{keepEmail(finalite)}</dd>
                    <dt className="pt-1 text-subtle">Base légale</dt>
                    <dd className="font-medium text-brand">{base}</dd>
                  </div>
                ))}
              </dl>
              <table className="hidden w-full border-collapse text-sm text-gray-700 sm:table">
                <thead>
                  <tr className="border-b border-gray-200">
                    <th className="py-3 pr-4 text-left font-semibold text-gray-900">Finalité</th>
                    <th className="py-3 text-left font-semibold text-gray-900">Base légale</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {PURPOSES.map(([finalite, base]) => (
                    <tr key={finalite}>
                      <td className="py-3 pr-4">{keepEmail(finalite)}</td>
                      <td className="py-3 font-medium text-brand">{base}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </LegalSection>

            {/* Section 4 */}
            <LegalSection id="destinataires" title="4. Destinataires">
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
                  <span><span className="font-medium">Service d&rsquo;envoi d&rsquo;<span className="whitespace-nowrap">e-mails</span> (Resend)</span> — acheminement des <span className="whitespace-nowrap">e-mails</span> de commande.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="mt-1.5 w-2 h-2 rounded-full bg-brand shrink-0" />
                  <span><span className="font-medium">WhatsApp</span> — si vous n’avez pas laissé d’<span className="whitespace-nowrap">e-mail</span>, la boutique peut vous y écrire au sujet de votre commande.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="mt-1.5 w-2 h-2 rounded-full bg-brand shrink-0" />
                  <span><span className="font-medium">Google</span> — affichage de la carte de la boutique, à votre demande, et mesure d&rsquo;audience si vous l&rsquo;acceptez. Google traite ces données sous sa propre responsabilité.</span>
                </li>
              </ul>
            </LegalSection>

            {/* Section 5 */}
            <LegalSection id="conservation" title="5. Durée de conservation">
              <p className="text-gray-700 leading-relaxed">
                Vos données personnelles liées aux commandes sont conservées pendant <span className="font-semibold">3 ans</span> à compter de la date de votre dernière commande, conformément aux obligations légales comptables et commerciales.
              </p>
              <p className="mt-3 text-gray-700 leading-relaxed">
                Au-delà de cette période, vos données sont anonymisées ou supprimées de manière sécurisée. Certaines données sont effacées bien plus tôt, 90 jours après la fin de la commande : pour un cadeau, le nom, le téléphone et l’adresse de la personne qui reçoit et le mot sur la carte ; pour toute commande, le nom de la personne qui a réceptionné le bouquet, l’expéditeur et la référence d’un mandat, et le motif d’annulation. Lorsqu’une commande est remboursée, le motif inscrit sur le remboursement est conservé avec les pièces de caisse.
              </p>
            </LegalSection>

            {/* Section 6 — Sécurité */}
            <LegalSection id="securite" title="6. Sécurité">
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
            </LegalSection>

            {/* Section 7 */}
            <LegalSection id="cookies" title="7. Cookies et contenus de tiers">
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
              <CookieChoices />
            </LegalSection>

            {/* Section 8 */}
            <LegalSection id="droits" title="8. Vos droits">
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
                <ShopContact type="email" className="font-medium" />
                {". En cas de difficulté, vous pouvez saisir l'"}
                <span className="font-medium">Instance Nationale de Protection des Données à Caractère Personnel (INPDP)</span>
                {"."}
              </p>
            </LegalSection>

            {/* Section 9 — Export */}
            <LegalSection id="export" title="9. Télécharger mes données">
              <p className="text-gray-700 leading-relaxed mb-6">
                Exercez votre droit à la portabilité directement ici. Saisissez l&rsquo;adresse <span className="whitespace-nowrap">e-mail</span> utilisée lors de vos commandes : nous vous y enverrons un lien sécurisé, valable 30 minutes, pour télécharger un fichier JSON contenant toutes vos données.
              </p>
              <DataExportForm />
            </LegalSection>

            {/* Section 10 */}
            <LegalSection id="contact" title="10. Contact">
              <p className="text-gray-700 leading-relaxed">
                Pour toute question relative à cette politique ou à vos données personnelles, contactez-nous :
              </p>
              <ul className="mt-3 space-y-2 text-gray-700">
                <li>
                  <span className="font-medium">Par <span className="whitespace-nowrap">e-mail</span> :</span>{" "}
                  <ShopContact type="email" />
                </li>
                <li>
                  <span className="font-medium">Par téléphone :</span>{" "}
                  <ShopContact type="phone" />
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
            </LegalSection>

            {/* Retour */}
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
