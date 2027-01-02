# TODO — Vitrine, refonte et réouverture de la commande

Suivi tâche par tâche de la [roadmap](roadmap.md). Chaque tâche tient en une PR, sauf mention contraire.
Les chemins sont relatifs à `apps/client/` quand rien n'est précisé.

Le fichier `todo.md` à la racine (sécurité avant mise en production) reste séparé ; E4 y renvoie.

---

## E0 — Filet de sécurité

Fait sur `chore/client-smoke-tests`. Tout tourne sur une API simulée (`e2e/support/api.ts`) : ni backend ni base requis.

| Commande (dans `apps/client`) | Rôle |
|---|---|
| `pnpm test:smoke` | Tests de fumée et parcours de commande, interrupteur ouvert puis fermé. |
| `pnpm test:visual` | Compare chaque écran à sa référence, en 390 px et 1440 px, pour les trois modes (`:closed`, `:open`, `:coming-soon` pour un seul). |
| `pnpm test:visual:update` | Remplace les références, après un changement visuel voulu et validé. `test:visual:candidates` capture dans `e2e/.candidates` sans les toucher. |

- [x] **E0-1 · Captures de référence** : 14 écrans × 2 largeurs dans `e2e/__screenshots__/`, comparées automatiquement.
- [x] **E0-2 · Tests de fumée** : chaque route publique répond et affiche son titre ; aucune erreur dans la page, aucun appel d’API imprévu.
- [x] **E0-3 · Parcours de commande** : carte produit → panier → checkout → confirmation, et suivi de commande.
- [x] **E0-4 · Deux modes** : `E2E_ORDERING=closed` construit et teste le site fermé. Les 6 tests du mode vitrine sont écrits et en attente (`test.fixme`) : les activer est la première tâche d’E1.

Relevé pendant E0 :

- **Corrigé** — au checkout, « Suivant » à l’étape 3 validait la commande sans afficher le récapitulatif de l’étape 4.
- Le texte courant s’affiche dans la police serif par défaut du navigateur : Inter n’est pas appliquée (confirme E2-1).
- Le logo du pied de page est presque invisible sur le fond vert (E3-2).
- `public/logo.svg` pèse 486 Ko (E3-0).
- Le checkout ne propose que le paiement à la livraison ; le virement bancaire existe dans la validation et les CGV mais pas à l’écran (E4-5).

## E1 — Mode vitrine

Spec : [spec-mode-vitrine.md](spec-mode-vitrine.md)

**Interrupteur**

- [x] **E1-1 · `src/lib/features.ts`** exportant `ORDERING_ENABLED`. Ajouter les deux variables à `.env.example` et corriger `NEXT_PUBLIC_GA_MEASUREMENT_ID` → `NEXT_PUBLIC_GA_ID` (C8).
- [x] **E1-2 · Backend : `OrderingEnabledGuard`** sur `POST /orders` public, réponse `503`. Test unitaire du garde.
  *Fait quand :* `POST /api/orders` renvoie `503` fermé et `201` ouvert ; `/admin/orders/walk-in` fonctionne dans les deux cas.

**Masquage**

- [x] **E1-3 · Extraire `AddToCartButton`** de `components/cards/product-card.tsx`, sans changement de comportement. `ProductCard` n'importe plus `useCart`.
  *Fait quand :* interrupteur ouvert, les captures de la carte sont identiques.
- [x] **E1-4 · `PurchaseAction` et `OrderingSoonNotice`** dans `components/commerce/`. Brancher `PurchaseAction` dans `ProductCard`.
- [x] **E1-5 · En-tête et pied de page.** Panier et « Suivre ma commande » conditionnés ; « CGV » conditionné dans le pied de page.
- [x] **E1-6 · Groupe de routes `app/(commande)/`** contenant `panier`, `checkout`, `order-verify` et `order-confirmation`, avec un `layout.tsx` qui redirige vers `/commande-en-ligne`. Lire d'abord la doc Next 16 embarquée (`node_modules/next/dist/docs/`).
  *Fait quand :* les URL sont inchangées, et les quatre `page.tsx` n'ont dans le diff rien d'autre que leur déplacement.
- [ ] **E1-7 · Backend : réactiver `RateLimitGuard`** dans `app.module.ts` — voir `todo.md` à la racine. Le formulaire de contact est public dès M1.
  *Fait quand :* le onzième `POST /api/email` en cinq minutes renvoie `429`.

**Annonce**

- [x] **E1-8 · Page `/commande-en-ligne`** avec métadonnées.
- [x] **E1-9 · Fiche bouquet `app/bouquets/[slug]/page.tsx`** (C1) : données de `GET /bouquets/slug/:slug`, galerie, description, composition, prix, `PurchaseAction`, message propre si le slug est inconnu. Composant client comme le reste du catalogue ; le passage en composant serveur et les métadonnées par bouquet sont reportés à E3-5.
- [x] **E1-10 · Contact pré-rempli** par `?bouquet=<nom du bouquet>`.

**Corrections**

- [x] **E1-11 · Liens morts** : `/about` dans le pied de page (C2), bouton de recherche de l'en-tête (C3).
- [x] **E1-12 · Filtre de catégorie par slug** dans `app/bouquets/page.tsx` (C4).
- [x] **E1-13 · Données structurées et textes** : JSON-LD de l'accueil (C5), `alt` du logo (C6), description et Open Graph de `layout.tsx` selon le mode, `noindex` conditionnel sur `/cgv`.
- [x] **E1-14 · `robots.txt` et `sitemap.ts`** (C9) : exclure les pages de commande ; ajouter pages légales, `/commande-en-ligne` et bouquets.
- [x] **E1-15 · `BOUQUETS_PAGE_SIZE`** (C7) : passé de 3 à 12.

**Clôture**

- [ ] **E1-16 · Recette** du § 10 de la spec, dans les deux modes. La partie client est couverte par `pnpm test:smoke` ; restent à vérifier à la main, backend démarré : `POST /api/orders` en `503` puis `201`, et une commande créée depuis l'admin.
- [ ] **E1-17 · Mise en ligne M1** : variables posées sur Netlify et Railway, toutes deux fermées.

## E2 — Fondations design

Spec : [spec-refonte-design-client.md](spec-refonte-design-client.md) § 3 à § 5

- [x] **E2-1 · Confirmer l'état des lieux** en inspectant le CSS généré : `tailwind.config.ts` non chargé, `bg-primary` invalide.
- [x] **E2-2 · Tokens dans `globals.css`** : un seul format de couleur, familles du § 5.1, `font-heading` et `font-body` reliées à `next/font`. Retirer le bloc `.dark`.
- [x] **E2-3 · Supprimer `tailwind.config.ts`** après reprise de ce qui sert ; mettre `components.json` à jour.
- [x] **E2-4 · Migration des couleurs — composants** (`components/**`).
- [x] **E2-5 · Migration des couleurs — pages vitrine** (`app/page.tsx`, `bouquets`, `categories`, `contact`, pages légales).
- [x] **E2-6 · Migration des couleurs — écrans de commande** (`panier`, `checkout`, `order-confirmation`, `OrderVerifyClient`, `order-timeline`). Interrupteur ouvert pour vérifier.
- [x] **E2-7 · Migration des `fontFamily` en ligne** vers `font-heading` (16 fichiers).
  *Fait quand, pour E2-4 à E2-7 :* captures identiques, et la recherche du § 5.2 ne renvoie rien.
- [x] **E2-8 · `Button`** adapté aux tokens, branché sur une page.
- [x] **E2-9 · `Container`, `Section`, `PageShell`** ; suppression des 12 marges de compensation de l'en-tête.
- [x] **E2-10 · `PageHeader`** ; remplacement dans les cinq pages concernées.
- [x] **E2-11 · `Field`, `Input`, `Textarea`, `Select`** ; branchement sur `contact`.
- [x] **E2-12 · `LegalPage`** ; branchement sur une des trois pages légales.
- [x] **E2-13 · Recette de fin d'E2** (§ 9 de la spec).

**Constats et choix d'E2**

- Les 28 captures de référence passent sans être régénérées : rien ne change à l'écran.
- Le texte courant reste dans la police serif du navigateur. Inter n'a jamais été appliquée ; `font-body` existe mais n'est posée sur `<body>` qu'en E3-1, avec Jost, pour ne revoir les captures qu'une fois.
- Neuf séparateurs des écrans de commande prenaient la couleur du texte parce que `--border` était invalide. Ils portent `border-current` pour rester identiques ; à reprendre en E4-4 à E4-6.
- `bg-primary` est valide : les boutons des états vide et erreur passent par `Button`.
- `PageHeader` apparaît en fondu, sans le glissement de 16 px d'origine : il n'a plus besoin d'état et reste un composant serveur.
- La fiche bouquet garde son propre décalage (`--spacing-header` + 1 rem) : la passer sur `PageShell` l'allonge de 12 rem. À faire en E3-5.
- Branchés : `PageShell` et `Container` sur 8 écrans, `PageHeader` sur 5, `Section` sur l'accueil, `Field` sur `contact` (les libellés sont maintenant reliés à leur champ), `LegalPage` sur `livraison`, `PageBanner` sur `/commande-en-ligne`, `Button` sur le panier et les états.
- Restent sur l'ancien balisage, à basculer en E3-9 : `cgv`, `politique-de-confidentialite` et sa page d'export.
- Les couleurs d'état (`red-600`, `green-600`…) restent en classes Tailwind dans les pages ; les tokens `success`, `warning`, `danger` existent et servent aux nouveaux composants.
- `tailwindcss-animate` n'est plus utilisé mais reste dans `package.json` : le retirer réécrit le lockfile (pnpm 12 en local, pnpm 10 sur Netlify).
- Lint : 10 erreurs au lieu de 12, toutes antérieures.

## E3 — Refonte des pages vitrine

Spec : [spec-refonte-design-client.md](spec-refonte-design-client.md) § 6 à § 8

- [x] **E3-0 · Éléments de la maquette « Accueil v3 »** : police Jost via `next/font`. Le logo reste `public/logo.svg`, passé en blanc dans le pied de page. La photo du bandeau du projet Claude Design est tronquée à 192 Ko par l’outil de lecture : à déposer à la main dans `apps/client/public/images/hero-boutique.png` ; en attendant, le bandeau affiche la photo Unsplash d’origine. Les photos de catégorie viennent de l’API (`imageUrl`).
- [x] **E3-1 · Tokens mis aux valeurs de la maquette** (§ 6.1 de la spec). Les gris de Tailwind sont reteintés dans `globals.css` pour s'accorder au fond ivoire : toutes les pages suivent, écrans de commande compris.
- [x] **E3-2 · En-tête et pied de page.** L'en-tête n'est plus fixe ni transparent sur l'accueil : plus aucun décalage à compenser dans les pages. Le menu mobile plein écran est remplacé par la navigation défilante de la maquette — à confirmer sur un vrai téléphone. La recherche de l'en-tête mène à `/bouquets?search=`.
- [x] **E3-3 · Accueil** selon la maquette, blocs du § 6.2 de la spec : bandeau, pastilles d’occasions, grille des bouquets mis en avant, réassurance, « Comment ça marche ? » (texte vitrine ou texte de la maquette selon l’interrupteur), JSON-LD. bloc « Que cherchez-vous ? » à droite du bandeau (occasion, zone de livraison, date ; seule l’occasion filtre pour l’instant), La page est un composant serveur ; les deux blocs alimentés par l’API (occasions, bouquets mis en avant) restent chargés côté navigateur. Leur rendu serveur demande un faux serveur d’API pour les tests : reporté, à traiter avec E3-5.
- [x] **E3-4 · Liste des bouquets** selon la maquette (PR #13), puis complétée par les compteurs, le prix barré et les étiquettes, le tri par popularité, « Livrable aujourd'hui » et le filtre « Couleur » (spec du catalogue).
- [ ] **E3-5 · Fiche bouquet** : mise en page redessinée sur `feature/refonte-fiche-bouquet` (fil d'Ariane, photo 4/5, catégorie, couleurs, composition, engagements), en attente de validation ; restent le composant serveur et `generateMetadata` (reportés d'E1-9) ; pas de maquette, à déduire du système de l'accueil et à faire valider avant les pages suivantes. JSON-LD `Product`.
- [ ] **E3-6 · Catégories** : mise en page selon la maquette faite (PR #13, avec compteur et prix minimum) ; reste le passage en composant serveur.
- [ ] **E3-7 · Contact** : page redessinée (moyens directs, coordonnées, formulaire, carte). Téléphone, e-mail, adresse, horaires, Instagram et Facebook sont modifiables depuis Réglages dans l’admin (`GET /shop-info`, `PATCH /admin/shop-info`, table `settings`, clés `shop.*`). Restent à brancher : les pages légales (numéro et e-mail écrits en dur), à traiter avec E3-9.
- [x] **E3-8 · Page d'annonce** : textes définitifs (introduction, trois étapes « Choisissez / Contactez-nous / Recevez », livraison à Djerba 7j/7) ; la page et le bloc d'annonce passent sur les composants du système (`Button`, `PageShell`, couleurs du site).
- [ ] **E3-9 · Pages légales** : `cgv`, `livraison`, `politique-de-confidentialite` sur `LegalPage`, texte inchangé.
- [x] **E3-10 · Cookies et états** : bannière et modale sur les composants du système (focus rendu à la fermeture, mouvement réduit respecté) ; état vide et état d’erreur harmonisés ; nouvelles pages d’erreur (`error.tsx`) et 404 (`not-found.tsx`). Le squelette de chargement partagé, inutilisé, est supprimé : chaque page garde le sien.
- [ ] **E3-11 · Textes alignés** : Djerba partout (D6) ; « Satisfait ou relivré » et « Livraison 7j/7 » écrits dans les CGV et la page Livraison (D9).
- [ ] **E3-12 · Recette de fin d'E3** et mise en ligne M2.

## E4 — Réouverture de la commande

Spec : [spec-mode-vitrine.md](spec-mode-vitrine.md) § 8

**Prérequis backend**

- [ ] **E4-1 · Prix recalculés côté serveur** dans `OrdersService.create` : le total vient des prix en base, pas du `unitPrice` reçu. Test couvrant un prix falsifié.
- [ ] **E4-2 · CSRF / `SameSite`** — voir `todo.md` à la racine, étape 1.

**Écrans**

- [ ] **E4-4 · Panier** au style, avec les composants de base.
- [ ] **E4-5 · Checkout** au style (855 lignes : découper en un composant par étape au passage).
- [ ] **E4-6 · Confirmation et suivi de commande** au style.
- [ ] **E4-7 · `AddToCartButton`** au style de la maquette (bouton « Ajouter » de la carte) ; panier et « Ma commande » dans l'en-tête.
- [ ] **E4-8 · Supprimer `src/stores/cart-store.ts`** s'il est toujours inutilisé (C10).

**Ouverture**

- [ ] **E4-9 · CGV relues** par un juriste.
- [ ] **E4-10 · Tests de fumée et parcours de commande verts**, interrupteur ouvert, sur un environnement de préproduction.
- [ ] **E4-11 · Bascule** : backend d'abord, puis client, puis commande de test en production.
- [ ] **E4-12 · Après bascule** : rediriger `/commande-en-ligne` vers `/bouquets`, rétablir les textes « commandez en ligne », vérifier l'indexation des CGV.

## E5 — Évolutions du catalogue (après M3)

Une spec par ligne avant de commencer.

- [ ] **E5-1 · Recherche guidée** : occasion, zone de Djerba, date. Le bloc est sur l'accueil ; seule l'occasion filtre.
- [x] **E5-2 · Couleur des bouquets** : attribut, saisie dans l'admin, filtre. Fait (EC8), couleurs des bouquets existants renseignées.
- [x] **E5-3 · Promotions et étiquettes** : prix barré, « Nouveau », « Livrable aujourd'hui », étiquette libre. Fait (EC5, EC7).
- [ ] **E5-4 · Lettre d'information.**
- [ ] **E5-5 · Compte client.**
