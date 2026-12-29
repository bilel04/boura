import type { Metadata } from "next";
import Link from "next/link";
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
          Conditions Générales de Vente
        </h1>
        <p className="mt-4 text-white/80 max-w-2xl mx-auto text-lg">
          Toute commande passée sur boura.tn implique l&rsquo;acceptation pleine
          et entière des présentes CGV.
        </p>
      </div>

      <div className="container mx-auto px-4 py-12 max-w-5xl">
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
          {/* Sommaire */}
          <aside className="lg:col-span-1">
            <div className="bg-white rounded-xl shadow-md p-6 sticky top-28">
              <h2
                className="text-sm font-bold uppercase tracking-wider mb-4 text-brand"
              >
                Sommaire
              </h2>
              <nav className="space-y-2">
                {articles.map((a) => (
                  <a
                    key={a.id}
                    href={`#${a.id}`}
                    className="block text-sm text-gray-600 hover:text-brand transition-colors py-0.5"
                  >
                    {a.title}
                  </a>
                ))}
              </nav>
            </div>
          </aside>

          {/* Contenu */}
          <main className="lg:col-span-3 space-y-10">
            {/* Article 1 */}
            <section
              id="art-1"
              className="bg-white rounded-xl shadow-md p-8 scroll-mt-28"
            >
              <h2
                className="text-xl font-bold text-gray-900 mb-4 font-heading"
              >
                Article 1 — Identification du Vendeur
              </h2>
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
                  <a
                    href="tel:+21627273760"
                    className="text-brand hover:underline"
                  >
                    +216 27 273 760
                  </a>
                </li>
                <li>
                  <span className="font-medium">Email :</span>{" "}
                  <a
                    href="mailto:contact@boura.tn"
                    className="text-brand hover:underline"
                  >
                    contact@boura.tn
                  </a>
                </li>
                <li>
                  <span className="font-medium">Hébergeur du site :</span>{" "}
                  Netlify, Inc.
                </li>
              </ul>
            </section>

            {/* Article 2 */}
            <section
              id="art-2"
              className="bg-white rounded-xl shadow-md p-8 scroll-mt-28"
            >
              <h2
                className="text-xl font-bold text-gray-900 mb-4 font-heading"
              >
                Article 2 — Objet
              </h2>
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
            </section>

            {/* Article 3 */}
            <section
              id="art-3"
              className="bg-white rounded-xl shadow-md p-8 scroll-mt-28"
            >
              <h2
                className="text-xl font-bold text-gray-900 mb-4 font-heading"
              >
                Article 3 — Produits
              </h2>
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
            </section>

            {/* Article 4 */}
            <section
              id="art-4"
              className="bg-white rounded-xl shadow-md p-8 scroll-mt-28"
            >
              <h2
                className="text-xl font-bold text-gray-900 mb-4 font-heading"
              >
                Article 4 — Prix
              </h2>
              <p className="text-gray-700 leading-relaxed">
                Les prix sont indiqués en{" "}
                <span className="font-semibold">
                  Dinars tunisiens (TND), toutes taxes comprises
                </span>
                . Les frais de livraison applicables sont précisés avant la
                validation définitive de la commande (voir la page{" "}
                <Link
                  href="/livraison"
                  className="text-brand hover:underline font-medium"
                >
                  Livraison
                </Link>
                ). Le prix applicable est celui en vigueur au moment de la
                validation de la commande.
              </p>
            </section>

            {/* Article 5 */}
            <section
              id="art-5"
              className="bg-white rounded-xl shadow-md p-8 scroll-mt-28"
            >
              <h2
                className="text-xl font-bold text-gray-900 mb-4 font-heading"
              >
                Article 5 — Commande
              </h2>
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
                d&rsquo;avance), par e-mail récapitulant les éléments. Sans
                adresse e-mail, le Client est prévenu par téléphone ou WhatsApp.
              </p>
            </section>

            {/* Article 6 */}
            <section
              id="art-6"
              className="bg-white rounded-xl shadow-md p-8 scroll-mt-28"
            >
              <h2
                className="text-xl font-bold text-gray-900 mb-4 font-heading"
              >
                Article 6 — Paiement
              </h2>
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
            </section>

            {/* Article 7 */}
            <section
              id="art-7"
              className="bg-white rounded-xl shadow-md p-8 scroll-mt-28"
            >
              <h2
                className="text-xl font-bold text-gray-900 mb-4 font-heading"
              >
                Article 7 — Livraison
              </h2>
              <p className="text-gray-700 leading-relaxed">
                Les modalités, zones, créneaux et frais de livraison sont
                détaillés dans la page{" "}
                <Link
                  href="/livraison"
                  className="text-brand hover:underline font-medium"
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
            </section>

            {/* Article 8 */}
            <section
              id="art-8"
              className="bg-white rounded-xl shadow-md p-8 scroll-mt-28"
            >
              <h2
                className="text-xl font-bold text-gray-900 mb-4 font-heading"
              >
                Article 8 — Droit de rétractation et exceptions
              </h2>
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
                <a
                  href="mailto:contact@boura.tn"
                  className="text-brand hover:underline"
                >
                  contact@boura.tn
                </a>{". Le Vendeur rembourse le montant payé dans un délai de 10 jours ouvrables à compter du retour du produit. Les frais de retour sont à la charge du Client."}
              </p>
            </section>

            {/* Article 9 */}
            <section
              id="art-9"
              className="bg-white rounded-xl shadow-md p-8 scroll-mt-28"
            >
              <h2
                className="text-xl font-bold text-gray-900 mb-4 font-heading"
              >
                Article 9 — Garantie de fraîcheur et réclamations
              </h2>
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
                <a
                  href="mailto:contact@boura.tn"
                  className="text-brand hover:underline"
                >
                  contact@boura.tn
                </a>{"."}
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
            </section>

            {/* Article 10 */}
            <section
              id="art-10"
              className="bg-white rounded-xl shadow-md p-8 scroll-mt-28"
            >
              <h2
                className="text-xl font-bold text-gray-900 mb-4 font-heading"
              >
                Article 10 — Indisponibilité et substitution
              </h2>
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
            </section>

            {/* Article 11 */}
            <section
              id="art-11"
              className="bg-white rounded-xl shadow-md p-8 scroll-mt-28"
            >
              <h2
                className="text-xl font-bold text-gray-900 mb-4 font-heading"
              >
                Article 11 — Données personnelles
              </h2>
              <p className="text-gray-700 leading-relaxed">
                Le traitement des données personnelles du Client est régi par la{" "}
                <Link
                  href="/politique-de-confidentialite"
                  className="text-brand hover:underline font-medium"
                >
                  Politique de confidentialité
                </Link>{", conforme à la loi organique n° 2004-63 du 27 juillet 2004 relative à la protection des données à caractère personnel."}
              </p>
            </section>

            {/* Article 12 */}
            <section
              id="art-12"
              className="bg-white rounded-xl shadow-md p-8 scroll-mt-28"
            >
              <h2
                className="text-xl font-bold text-gray-900 mb-4 font-heading"
              >
                Article 12 — Propriété intellectuelle
              </h2>
              <p className="text-gray-700 leading-relaxed">
                L&rsquo;ensemble des éléments du site boura.tn (textes,
                photographies, logos, charte graphique, enseigne « Boura ») est
                protégé et demeure la propriété exclusive du Vendeur. Toute
                reproduction non autorisée est interdite.
              </p>
            </section>

            {/* Article 13 */}
            <section
              id="art-13"
              className="bg-white rounded-xl shadow-md p-8 scroll-mt-28"
            >
              <h2
                className="text-xl font-bold text-gray-900 mb-4 font-heading"
              >
                Article 13 — Force majeure
              </h2>
              <p className="text-gray-700 leading-relaxed">
                La responsabilité du Vendeur ne saurait être engagée en cas
                d&rsquo;inexécution résultant d&rsquo;un cas de force majeure au
                sens du droit tunisien (catastrophe naturelle, grève,
                interruption des réseaux, etc.).
              </p>
            </section>

            {/* Article 14 */}
            <section
              id="art-14"
              className="bg-white rounded-xl shadow-md p-8 scroll-mt-28"
            >
              <h2
                className="text-xl font-bold text-gray-900 mb-4 font-heading"
              >
                Article 14 — Droit applicable et litiges
              </h2>
              <p className="text-gray-700 leading-relaxed">
                Les présentes CGV sont soumises au{" "}
                <span className="font-semibold">droit tunisien</span>. En cas de
                litige, le Client peut adresser une réclamation à{" "}
                <a
                  href="mailto:contact@boura.tn"
                  className="text-brand hover:underline"
                >
                  contact@boura.tn
                </a>{" "}
                afin de rechercher une solution amiable. À défaut
                d&rsquo;accord, le litige sera porté devant les{" "}
                <span className="font-medium">tribunaux compétents de Djerba</span>
                {", conformément aux règles de droit commun."}
              </p>
            </section>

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
