import type { Metadata } from "next";
import Link from "next/link";
import { MessageSquareWarning, Truck } from "lucide-react";
import { LegalPage, LegalSection } from "@/components/ui/legal-page";
import { ShopContact } from "@/components/ui/shop-contact";
import { ORDERING_ENABLED } from "@/lib/features";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = {
  ...pageMetadata({
    title: "Conditions Générales de Vente",
    path: "/cgv",
    description:
      "Conditions générales de vente du site boura.tn — fleurs, bouquets et compositions florales livrés à Djerba, Tunisie.",
  }),
  // Terms of sale are not offered for indexing while nothing is sold online.
  robots: { index: ORDERING_ENABLED, follow: true },
};

const LAST_UPDATED = "24 décembre 2026";

const articles = [
  { id: "art-1", title: "Art. 1 — Identification du Vendeur" },
  { id: "art-2", title: "Art. 2 — Objet" },
  { id: "art-3", title: "Art. 3 — Produits" },
  { id: "art-4", title: "Art. 4 — Prix" },
  { id: "art-5", title: "Art. 5 — Commande" },
  { id: "art-6", title: "Art. 6 — Paiement" },
  { id: "art-7", title: "Art. 7 — Livraison" },
  { id: "art-8", title: "Art. 8 — Droit de rétractation" },
  { id: "art-9", title: "Art. 9 — Garantie de fraîcheur" },
  { id: "art-10", title: "Art. 10 — Indisponibilité" },
  { id: "art-11", title: "Art. 11 — Données personnelles" },
  { id: "art-12", title: "Art. 12 — Propriété intellectuelle" },
  { id: "art-13", title: "Art. 13 — Force majeure" },
  { id: "art-14", title: "Art. 14 — Droit applicable et litiges" },
];

function Bullet({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <li className="flex items-start gap-2">
      <span className="mt-1.5 w-2 h-2 rounded-full bg-brand shrink-0" />
      <span>{children}</span>
    </li>
  );
}

export default function CgvPage() {
  return (
    <LegalPage
      title="Conditions Générales de Vente"
      eyebrow={`Dernière mise à jour : ${LAST_UPDATED}`}
      lead="Toute commande passée sur boura.tn implique l’acceptation pleine et entière des présentes CGV."
      toc={articles}
      shortcuts={[
        { id: "art-7", icon: <Truck aria-hidden className="size-5" />, title: "Livraison", text: "Article 7" },
        { id: "art-9", icon: <MessageSquareWarning aria-hidden className="size-5" />, title: "Réclamation", text: "Article 9" },
      ]}
    >
            {/* Article 1 */}
            <LegalSection id="art-1" title="Article 1 — Identification du Vendeur">
              <ul className="space-y-1.5 text-gray-700">
                <li>
                  <span className="font-medium">Enseigne :</span> Boura
                </li>
                <li>
                  <span className="font-medium">Exploitant :</span> [À compléter]
                </li>
                <li>
                  <span className="font-medium">Statut :</span> Entreprise
                  individuelle (patente)
                </li>
                <li>
                  <span className="font-medium">Adresse :</span> [À compléter],
                  Djerba, Tunisie
                </li>
                <li>
                  <span className="font-medium">Matricule fiscal :</span> [À
                  compléter]
                </li>
                <li>
                  <span className="font-medium">N° de patente :</span> [À
                  compléter]
                </li>
                <li>
                  <span className="font-medium">Téléphone :</span>{" "}
                  <ShopContact type="phone" />
                </li>
                <li>
                  <span className="font-medium">Email :</span>{" "}
                  <ShopContact type="email" />
                </li>
                <li>
                  <span className="font-medium">Hébergeur du site :</span>{" "}
                  Netlify, Inc.
                </li>
              </ul>
            </LegalSection>

            {/* Article 2 */}
            <LegalSection id="art-2" title="Article 2 — Objet">
              <p className="text-gray-700 leading-relaxed">
                Les présentes CGV s&rsquo;appliquent à la vente en ligne de
                fleurs, bouquets, compositions florales, plantes et accessoires
                proposés par Boura sur boura.tn, livrés sur l&rsquo;île de{" "}
                <span className="font-medium">Djerba</span>.
              </p>
              <p className="mt-3 text-gray-700 leading-relaxed">
                Le Vendeur se réserve le droit de modifier les présentes CGV à
                tout moment. Les CGV applicables sont celles en vigueur à la
                date de la commande.
              </p>
            </LegalSection>

            {/* Article 3 */}
            <LegalSection id="art-3" title="Article 3 — Produits">
              <p className="text-gray-700 leading-relaxed">
                Les produits sont présentés avec la plus grande exactitude
                possible. Les photographies sont fournies à titre indicatif.
              </p>
              <p className="mt-3 text-gray-700 leading-relaxed">
                S&rsquo;agissant de produits naturels, de légères variations de
                couleur, de taille ou de composition peuvent survenir selon les
                saisons et la disponibilité des fleurs. Le Vendeur
                s&rsquo;engage à respecter le style, la gamme de couleurs et la
                valeur de la composition commandée.
              </p>
            </LegalSection>

            {/* Article 4 */}
            <LegalSection id="art-4" title="Article 4 — Prix">
              <p className="text-gray-700 leading-relaxed">
                Les prix sont indiqués en{" "}
                <span className="font-semibold">
                  Dinars tunisiens (TND), toutes taxes comprises
                </span>
                . Les frais de livraison applicables sont précisés avant la
                validation définitive de la commande (voir la page{" "}
                <Link
                  href="/livraison"
                  className="text-brand underline underline-offset-2 font-medium"
                >
                  Livraison
                </Link>
                ). Le prix applicable est celui en vigueur au moment de la
                validation de la commande.
              </p>
            </LegalSection>

            {/* Article 5 */}
            <LegalSection id="art-5" title="Article 5 — Commande">
              <p className="text-gray-700 leading-relaxed mb-4">
                Le processus de commande comprend les étapes suivantes :
              </p>
              <ol className="space-y-2 text-gray-700 list-none">
                {[
                  "Sélection des produits et ajout au panier",
                  "Vérification du panier (produits + livraison)",
                  "Saisie des informations de livraison",
                  "Choix de la date de livraison souhaitée",
                  "Choix du mode de paiement",
                  "Récapitulatif final permettant de vérifier et corriger la commande",
                  "Validation définitive de la commande",
                ].map((step, i) => (
                  <li key={step} className="flex items-start gap-3">
                    <span
                      className="shrink-0 w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold text-white bg-brand"
                    >
                      {i + 1}
                    </span>
                    <span className="pt-0.5">{step}</span>
                  </li>
                ))}
              </ol>
              <p className="mt-5 text-gray-700 leading-relaxed">
                La validation vaut conclusion du contrat. Le Vendeur accuse
                réception de la commande, puis la{" "}
                <span className="font-semibold">confirme</span> après
                vérification (disponibilité et, le cas échéant, paiement
                d&rsquo;avance), par <span className="whitespace-nowrap">e-mail</span> récapitulant les éléments. Sans
                adresse <span className="whitespace-nowrap">e-mail</span>, le Client est prévenu par téléphone ou WhatsApp.
              </p>
            </LegalSection>

            {/* Article 6 */}
            <LegalSection id="art-6" title="Article 6 — Paiement">
              <p className="text-gray-700 leading-relaxed mb-4">
                Le règlement s&rsquo;effectue selon l&rsquo;un des moyens
                suivants :
              </p>
              <ul className="space-y-3 text-gray-700">
                <Bullet>
                  <span>
                    <span className="font-medium">
                      Paiement à la livraison (espèces)
                    </span>{" "}
                    — le montant total est réglé au livreur à la remise.
                    Indisponible pour un cadeau livré à un tiers.
                  </span>
                </Bullet>
                <Bullet>
                  <span>
                    <span className="font-medium">Paiement en boutique</span> —
                    à la boutique Boura, Midoun Center, ou à celle choisie pour
                    le retrait.
                  </span>
                </Bullet>
                <Bullet>
                  <span>
                    <span className="font-medium">Virement bancaire</span> — les
                    coordonnées bancaires (RIB) sont communiquées après la
                    commande. La préparation débute à réception effective du
                    virement.
                  </span>
                </Bullet>
                <Bullet>
                  <span>
                    <span className="font-medium">
                      Mandat Western Union ou MoneyGram
                    </span>{" "}
                    — le Client envoie le montant au bénéficiaire indiqué, puis
                    saisit la référence sur la page de suivi de sa commande.
                  </span>
                </Bullet>
              </ul>
              <p className="mt-4 text-gray-700 leading-relaxed">
                Seuls les moyens affichés au moment de la commande sont
                proposés. Un paiement d&rsquo;avance doit parvenir avant
                l&rsquo;échéance indiquée au Client ; à défaut, la commande est
                annulée et le créneau libéré.
              </p>
              <p className="mt-3 text-gray-700 leading-relaxed">
                <span className="font-medium">Remboursement.</span> Il se fait en
                espèces, en boutique, au Client ou à la personne qu&rsquo;il
                désigne par écrit, dont le nom est noté. Si personne ne peut se
                présenter, il est envoyé par mandat, frais d&rsquo;envoi déduits.
              </p>
              <p className="mt-4 text-sm text-gray-500 bg-gray-50 rounded-lg px-4 py-3">
                Le Vendeur ne collecte aucune donnée de carte bancaire. Aucun
                paiement par carte en ligne n&rsquo;est proposé sur ce site.
              </p>
            </LegalSection>

            {/* Article 7 */}
            <LegalSection id="art-7" title="Article 7 — Livraison">
              <p className="text-gray-700 leading-relaxed">
                Les modalités, zones, créneaux et frais de livraison sont
                détaillés dans la page{" "}
                <Link
                  href="/livraison"
                  className="text-brand underline underline-offset-2 font-medium"
                >
                  Livraison
                </Link>
                , qui fait partie intégrante des présentes CGV.
              </p>
              <p className="mt-3 text-gray-700 leading-relaxed">
                Le Client est responsable de l&rsquo;exactitude des informations
                de livraison (adresse, nom et téléphone du destinataire). Le
                Vendeur ne saurait être tenu responsable d&rsquo;un retard ou
                d&rsquo;une non-livraison résultant d&rsquo;informations
                erronées ou incomplètes.
              </p>
            </LegalSection>

            {/* Article 8 */}
            <LegalSection id="art-8" title="Article 8 — Droit de rétractation et exceptions">
              <p className="text-gray-700 leading-relaxed">
                Conformément à la{" "}
                <span className="font-medium">
                  loi n° 2000-83 du 9 août 2000
                </span>{" "}
                relative aux échanges et au commerce électroniques, le Client
                dispose en principe d&rsquo;un délai de rétractation de{" "}
                <span className="font-semibold">10 jours ouvrables</span> à
                compter de la réception des marchandises.
              </p>
              <div className="mt-4 border border-amber-200 bg-amber-50 rounded-lg p-4">
                <p className="text-sm font-semibold text-amber-800 mb-2">
                  Exception applicable aux produits floraux (art. 32, loi
                  n° 2000-83)
                </p>
                <p className="text-sm text-amber-700 leading-relaxed mb-2">
                  Le droit de rétractation{" "}
                  <span className="font-bold">ne s&rsquo;applique pas</span> :
                </p>
                <ul className="space-y-1.5 text-sm text-amber-700">
                  <Bullet>
                    Aux compositions et bouquets{" "}
                    <span className="font-medium">
                      confectionnés selon des caractéristiques personnalisées
                    </span>{" "}
                    demandées par le Client
                  </Bullet>
                  <Bullet>
                    Aux produits{" "}
                    <span className="font-medium">
                      périssables ou susceptibles de se détériorer rapidement
                    </span>{" "}
                    (fleurs fraîches, plantes)
                  </Bullet>
                </ul>
              </div>
              <p className="mt-4 text-gray-700 leading-relaxed">
                Pour les éventuels produits non périssables et non personnalisés
                (ex. : vases, accessoires) éligibles à la rétractation, le
                Client notifie sa décision par email à{" "}
                <ShopContact type="email" />{". Le Vendeur rembourse le montant payé dans un délai de 10 jours ouvrables à compter du retour du produit. Les frais de retour sont à la charge du Client."}
              </p>
            </LegalSection>

            {/* Article 9 */}
            <LegalSection id="art-9" title="Article 9 — Garantie de fraîcheur et réclamations">
              <p className="text-gray-700 leading-relaxed">
                Le Vendeur s&rsquo;engage à livrer des produits frais et
                conformes à la commande.
              </p>
              <p className="mt-3 text-gray-700 leading-relaxed">
                À la livraison, le Client (ou le destinataire) est invité à{" "}
                <span className="font-medium">
                  vérifier la fraîcheur et la conformité du produit en présence
                  du livreur
                </span>
                . En cas de produit non conforme, abîmé ou présentant un défaut
                manifeste, une réclamation doit être adressée dans un délai de{" "}
                <span className="font-semibold">24 à 48 heures</span> à compter
                de la réception, accompagnée de{" "}
                <span className="font-medium">photographies</span>, à{" "}
                <ShopContact type="email" />{"."}
              </p>
              <p className="mt-3 text-gray-700 leading-relaxed">
                Après vérification, le Vendeur procède, selon le cas, au{" "}
                <span className="font-medium">remplacement</span> ou au{" "}
                <span className="font-medium">remboursement</span> du produit.
                La garantie de fraîcheur ne couvre pas la détérioration
                naturelle des fleurs au-delà d&rsquo;une durée de vie normale,
                ni un défaut d&rsquo;entretien (manque d&rsquo;eau, exposition,
                etc.).
              </p>
            </LegalSection>

            {/* Article 10 */}
            <LegalSection id="art-10" title="Article 10 — Indisponibilité et substitution">
              <p className="text-gray-700 leading-relaxed">
                Conformément à l&rsquo;article 35 de la loi n° 2000-83, en cas
                d&rsquo;indisponibilité d&rsquo;un produit commandé (notamment
                d&rsquo;une variété de fleur selon la saison), le Vendeur en
                informe le Client dans les meilleurs délais et propose, au choix
                du Client :
              </p>
              <ul className="mt-3 space-y-2 text-gray-700">
                <Bullet>
                  Une substitution par un produit de valeur et de style
                  équivalents
                </Bullet>
                <Bullet>
                  Le remboursement intégral de la somme payée
                </Bullet>
              </ul>
            </LegalSection>

            {/* Article 11 */}
            <LegalSection id="art-11" title="Article 11 — Données personnelles">
              <p className="text-gray-700 leading-relaxed">
                Le traitement des données personnelles du Client est régi par la{" "}
                <Link
                  href="/politique-de-confidentialite"
                  className="text-brand underline underline-offset-2 font-medium"
                >
                  Politique de confidentialité
                </Link>{", conforme à la loi organique n° 2004-63 du 27 juillet 2004 relative à la protection des données à caractère personnel."}
              </p>
            </LegalSection>

            {/* Article 12 */}
            <LegalSection id="art-12" title="Article 12 — Propriété intellectuelle">
              <p className="text-gray-700 leading-relaxed">
                L&rsquo;ensemble des éléments du site boura.tn (textes,
                photographies, logos, charte graphique, enseigne « Boura ») est
                protégé et demeure la propriété exclusive du Vendeur. Toute
                reproduction non autorisée est interdite.
              </p>
            </LegalSection>

            {/* Article 13 */}
            <LegalSection id="art-13" title="Article 13 — Force majeure">
              <p className="text-gray-700 leading-relaxed">
                La responsabilité du Vendeur ne saurait être engagée en cas
                d&rsquo;inexécution résultant d&rsquo;un cas de force majeure au
                sens du droit tunisien (catastrophe naturelle, grève,
                interruption des réseaux, etc.).
              </p>
            </LegalSection>

            {/* Article 14 */}
            <LegalSection id="art-14" title="Article 14 — Droit applicable et litiges">
              <p className="text-gray-700 leading-relaxed">
                Les présentes CGV sont soumises au{" "}
                <span className="font-semibold">droit tunisien</span>. En cas de
                litige, le Client peut adresser une réclamation à{" "}
                <ShopContact type="email" />{" "}
                afin de rechercher une solution amiable. À défaut
                d&rsquo;accord, le litige sera porté devant les{" "}
                <span className="font-medium">tribunaux compétents de Djerba</span>
                {", conformément aux règles de droit commun."}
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
