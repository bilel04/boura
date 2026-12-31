# Spec — Mode vitrine : commande en ligne fermée, puis réouverture

| | |
|---|---|
| **Statut** | E1 développé, sauf la limitation de débit · E4 à faire |
| **Epics** | E1 (fermeture), E4 (réouverture) — voir [roadmap.md](roadmap.md) |
| **Branche** | `feature/mode-vitrine` |
| **Périmètre** | `apps/client`, `apps/backend` |
| **Date** | 5 octobre 2026 |

## 1. Besoin

Le site client doit pouvoir être mis en ligne comme vitrine : le visiteur parcourt les bouquets et les catégories, lit les informations, contacte la boutique, mais ne peut pas commander en ligne. La commande en ligne est annoncée comme à venir.

La fermeture doit être réversible avec le moins d'effort possible.

## 2. Hors périmètre

- Le style des pages : voir [spec-refonte-design-client.md](spec-refonte-design-client.md).
- L'admin : aucun changement. Les commandes saisies en magasin, par téléphone ou via les réseaux (`/admin/orders/draft`, `/admin/orders/walk-in`) continuent de fonctionner.
- La collecte d'e-mails « prévenez-moi à l'ouverture » et la lettre d'information (décision D5 de la roadmap).
- Toute suppression de code du parcours de commande.

## 3. Principe

Un interrupteur unique, `ORDERING_ENABLED`, avec deux valeurs :

| Valeur | Comportement |
|---|---|
| `false` ou absent | **Mode vitrine.** C'est la valeur sûre par défaut. |
| `true` | **Commande ouverte.** Comportement actuel du site. |

Il existe en deux exemplaires, parce que le client et le backend sont déployés séparément (Netlify et Render) :

| Variable | Application | Lue dans |
|---|---|---|
| `NEXT_PUBLIC_ORDERING_ENABLED` | client | `src/lib/features.ts`, et nulle part ailleurs |
| `ORDERING_ENABLED` | backend | `OrderingEnabledGuard`, et nulle part ailleurs |

`NEXT_PUBLIC_*` est figé à la compilation : changer la valeur sur Netlify ne prend effet qu'après un nouveau déploiement.

```ts
// apps/client/src/lib/features.ts
export const ORDERING_ENABLED =
  process.env.NEXT_PUBLIC_ORDERING_ENABLED === "true";
```

Aucun composant ne lit `process.env` directement. Les points où l'interrupteur est consulté sont listés au § 4 ; en ajouter un demande de mettre ce tableau à jour.

## 4. Points de contact côté client

| # | Fichier | Aujourd'hui | En mode vitrine |
|---|---|---|---|
| 1 | `components/layout/header.tsx` | Icône panier avec compteur ; lien « Suivre ma commande ». | Icône panier absente. Lien « Suivre ma commande » absent. |
| 2 | `components/layout/footer.tsx` | Liens « Suivre ma commande » et « CGV ». | Les deux absents. |
| 3 | `components/cards/product-card.tsx` | Deux boutons d'ajout au panier (survol bureau, bouton mobile). | Boutons absents. La carte reste un lien vers le détail. |
| 4 | `app/panier/`, `app/checkout/`, `app/order-verify/`, `app/order-confirmation/` | Accessibles. | `panier` et `checkout` redirigent vers `/commande-en-ligne` ; le suivi (`order-verify`, `order-confirmation`) reste accessible pour les commandes déjà passées (lot 3, C9 ; remplace la décision D4). |
| 5 | `app/bouquets/[slug]/` (à créer) | N'existe pas : 404. | Fiche du bouquet avec le bloc d'annonce à la place du bouton d'achat. |
| 6 | `app/commande-en-ligne/` (à créer) | — | Page d'annonce. |
| 7 | `app/layout.tsx` | Description et Open Graph : « Commandez vos bouquets en ligne… ». | Texte de vitrine : « Découvrez nos bouquets… ». |
| 8 | `app/cgv/page.tsx` | Indexable. | `noindex` tant qu'aucune vente en ligne n'a lieu. |

### Règles de mise en œuvre

**Boutons d'achat.** La logique d'ajout au panier sort de `ProductCard` vers un composant `AddToCartButton`. `ProductCard` n'importe plus `useCart`. Un composant `PurchaseAction` choisit quoi afficher :

```tsx
// components/commerce/purchase-action.tsx
export function PurchaseAction(props: PurchaseActionProps) {
  return ORDERING_ENABLED ? <AddToCartButton {...props} /> : <OrderingSoonNotice {...props} />;
}
```

La carte produit et la fiche bouquet utilisent toutes deux `PurchaseAction`. À la réouverture, rien n'est à modifier dans ces deux écrans.

**Routes fermées.** `panier` et `checkout`, sous `app/(commande)/`, redirigent vers `/commande-en-ligne` quand l'interrupteur est fermé (un `layout.tsx` chacun). `order-verify` et `order-confirmation` restent ouverts : refermer la commande ne doit pas couper le suivi des commandes en cours.

> `apps/client/AGENTS.md` impose de lire `node_modules/next/dist/docs/` avant d'écrire du code : Next 16 a changé des conventions (l'admin utilise par exemple `proxy.ts` et non `middleware.ts`). Vérifier le comportement des groupes de routes et de `redirect()` dans cette version avant de coder ce point.

**Fournisseur de panier.** `CartProvider` reste monté dans le layout racine. Il ne coûte rien et évite de conditionner l'arbre des fournisseurs.

**Panier déjà enregistré.** La clé `boura-cart` du `localStorage` n'est ni lue pour affichage ni effacée en mode vitrine.

## 5. Contenu de l'annonce

Deux formes, un même message.

**Bloc `OrderingSoonNotice`** — sur la fiche bouquet, à la place du bouton d'achat :

- Titre : « Commande en ligne bientôt disponible »
- Texte : « En attendant, commandez ce bouquet directement auprès de nous. »
- Actions (décision D3) : appeler (`tel:+21627273760`), WhatsApp (`https://wa.me/21627273760`, nom du bouquet en message), écrire (`/contact?bouquet=<nom>`), Instagram.

Sur la carte produit, la version compacte n'affiche rien de plus que le prix : la carte mène à la fiche, qui porte l'annonce.

**Page `/commande-en-ligne`** — destination des redirections :

- Même message, développé, avec les mêmes moyens de contact et un lien vers `/bouquets`.
- Indexable, présente dans le sitemap.

**Formulaire de contact.** Quand `?bouquet=<nom>` est présent, le sujet est pré-rempli : « Commande : <nom> ».

Les textes définitifs sont à rédiger dans le lot E3 ; ceux-ci suffisent pour M1.

## 6. Backend

Masquer les boutons ne ferme pas l'API : `POST /api/orders` est public et accepterait toujours une commande envoyée à la main.

| Élément | Détail |
|---|---|
| Garde | `OrderingEnabledGuard` dans `src/common/`, lit `ORDERING_ENABLED` via `ConfigService`. |
| Route protégée | `POST /orders` de `OrdersPublicController`, et elle seule. |
| Réponse si fermé | `503 Service Unavailable`, message « La commande en ligne n'est pas encore ouverte. » |
| Routes non touchées | `GET /orders/number/:orderNumber`, `POST /orders/verify`, tout `/admin/orders/*`, `/gdpr/*`, `/email`. |

**Limitation de débit.** `RateLimitGuard` est commenté dans `app.module.ts`. Il est réactivé dans E1 : `POST /email` (formulaire de contact) est public dès la première mise en ligne et envoie des e-mails. Détail dans `todo.md` à la racine.

## 7. Corrections embarquées dans E1

Relevées pendant l'audit. Elles concernent directement la crédibilité d'une vitrine, d'où leur place ici plutôt que dans la refonte.

| # | Constat | Correction |
|---|---|---|
| C1 | `ProductCard` pointe vers `/bouquets/<slug>`, route inexistante. | Créer la fiche bouquet (point 5 du § 4). L'API `GET /bouquets/slug/:slug` existe déjà. |
| C2 | Le footer pointe vers `/about`, route inexistante. | Retirer le lien, ou créer la page dans E3. |
| C3 | Le bouton de recherche de l'en-tête ne fait rien. | Le faire pointer vers `/bouquets` avec le champ de recherche actif, ou le retirer. |
| C4 | Les liens de catégorie utilisent le slug (`?category=fete-des-meres`), mais `bouquets/page.tsx` le compare au **nom** de la catégorie. Le filtre échoue dès que nom et slug diffèrent. | Comparer au slug. |
| C5 | Le JSON-LD de l'accueil contient un téléphone factice (`+216-12-345-678`) et une note `4.8` sur `127` avis qui ne correspond à aucune donnée. | Mettre le vrai numéro ; retirer `aggregateRating`. |
| C6 | Le logo a pour texte alternatif « FleurArt » (en-tête et pied de page). | « Boura ». |
| C7 | `BOUQUETS_PAGE_SIZE` vaut `3`. | Vérifier s'il s'agit d'une valeur de test ; sinon passer à un multiple de la grille (12). |
| C8 | `.env.example` déclare `NEXT_PUBLIC_GA_MEASUREMENT_ID`, le code lit `NEXT_PUBLIC_GA_ID`. | Aligner `.env.example`, y ajouter les deux variables de l'interrupteur. |
| C9 | `robots.txt` n'exclut pas les pages de commande ; le sitemap ne contient ni les pages légales ni les bouquets. | Exclure `/panier`, `/checkout`, `/order-verify`, `/order-confirmation` dans tous les modes. Compléter le sitemap. |
| C10 | `src/stores/cart-store.ts` n'est importé nulle part ; le panier réel est dans `src/contexts/cart/`. | Le signaler dans E4, ne pas y toucher maintenant. |

## 8. Procédure de réouverture (E4)

### Prérequis

- [ ] **Prix recalculés côté serveur.** `OrdersService.create` additionne les `unitPrice` reçus du navigateur. Le total doit venir des prix en base.
- [ ] **Points CSRF / `SameSite`** de `todo.md` traités (la limitation de débit est active depuis E1).
- [ ] **Écrans de commande mis au style** : `panier`, `checkout`, `order-confirmation`, `order-verify`, avec les composants de base d'E2.
- [ ] **CGV relues** par un juriste, zone de livraison cohérente avec le reste du site (décision D6).
- [ ] **E-mail de confirmation** vérifié : le lien pointe vers `FRONTEND_CLIENT_URL/order-confirmation/…`.
- [ ] Tests de fumée verts avec l'interrupteur ouvert.

### Bascule

1. Render : `ORDERING_ENABLED=true`, redémarrage du backend.
2. Netlify : `NEXT_PUBLIC_ORDERING_ENABLED=true`, **nouveau déploiement**.
3. Passer une commande de test de bout en bout en production, puis l'annuler depuis l'admin.

Le backend passe en premier : dans l'ordre inverse, le site afficherait un bouton d'achat qui renvoie une erreur 503.

### Retour arrière

Remettre `NEXT_PUBLIC_ORDERING_ENABLED=false` et redéployer le client, puis `ORDERING_ENABLED=false` côté backend. Les commandes déjà passées restent consultables.

### Après la bascule

- Retirer le `noindex` des CGV se fait tout seul (point 8 du § 4) ; vérifier.
- `/commande-en-ligne` redirige d'elle-même vers `/bouquets` dès que l'interrupteur est ouvert ; vérifier.
- Supprimer `src/stores/cart-store.ts` s'il est toujours inutilisé (C10).

## 9. Configuration

| Variable | Application | Rôle | Défaut |
|---|---|---|---|
| `NEXT_PUBLIC_ORDERING_ENABLED` | client | Affiche le parcours de commande. | absent = fermé |
| `ORDERING_ENABLED` | backend | Autorise `POST /orders`. | absent = suit `NEXT_PUBLIC_ORDERING_ENABLED` |

**En local**, un seul fichier `.env` à la racine du dépôt sert les trois applications. Le backend le lit en entier ; le client n’en prend que les `NEXT_PUBLIC_*` ; l’admin prend `NEXT_PUBLIC_*`, `NEXTAUTH_*`, `GOOGLE_*` et `API_URL` (voir leur `next.config.ts`). Une seule ligne, `NEXT_PUBLIC_ORDERING_ENABLED=true`, ouvre donc le site et l’API. Redémarrer les serveurs après un changement.

**En production**, client et backend sont déployés séparément : chaque hébergeur porte sa variable, et une variable définie par l’hébergeur garde la priorité sur le fichier.

## 10. Recette

À dérouler **dans les deux modes**.

**Interrupteur fermé**

- [ ] Aucune icône panier dans l'en-tête, en bureau comme dans le menu mobile.
- [ ] Aucun bouton d'ajout au panier sur l'accueil ni sur `/bouquets`.
- [ ] Une carte produit ouvre la fiche du bouquet, qui affiche l'annonce et les moyens de contact.
- [ ] `/panier` et `/checkout` redirigent vers `/commande-en-ligne` ; `/order-verify` et `/order-confirmation/<n°>` restent accessibles.
- [ ] Six envois du formulaire de contact en quinze minutes : le dernier reçoit `429`.
- [ ] `POST /api/orders` répond `503`.
- [ ] Une commande créée depuis l'admin (brouillon, vente en magasin) fonctionne.
- [ ] « Écrire » depuis une fiche ouvre le contact avec le sujet pré-rempli.
- [ ] Ni « Suivre ma commande » ni « CGV » dans la navigation.
- [ ] Aucun lien du site ne mène à une 404.

**Interrupteur ouvert**

- [ ] Ajout au panier depuis une carte et depuis une fiche ; le compteur de l'en-tête suit.
- [ ] Panier → checkout → confirmation : parcours complet, e-mail reçu.
- [ ] « Suivre ma commande » retrouve la commande avec le numéro et l'e-mail.
- [ ] L'annonce n'apparaît nulle part.
