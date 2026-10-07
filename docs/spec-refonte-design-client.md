# Spec — Refonte du style du site client

| | |
|---|---|
| **Statut** | E2 développé · E3 en cours (en-tête, pied de page, accueil, liste des bouquets et catégories faits) · direction artistique : maquette « Accueil v3 » |
| **Epics** | E2, E3 — voir [roadmap.md](roadmap.md) |
| **Branches** | `feature/design-fondations`, puis `feature/refonte-<page>` |
| **Périmètre** | `apps/client` |
| **Date** | 5 octobre 2026 |

## 1. Besoin

Refondre l'apparence du site client sans régression fonctionnelle, et de façon que les écrans de commande, masqués pendant la refonte, puissent être remis au style rapidement à la réouverture.

## 2. Hors périmètre

- Le comportement du mode vitrine : voir [spec-mode-vitrine.md](spec-mode-vitrine.md).
- La mise en page des écrans de commande (`panier`, `checkout`, `order-confirmation`, `order-verify`) : traitée dans E4. Ils sont en revanche inclus dans la migration vers les tokens (§ 4).
- L'admin.
- Le thème sombre : des variables `.dark` existent dans `globals.css` mais rien ne les active. Elles sont retirées, pas complétées.

## 3. État des lieux

| Constat | Mesure | Conséquence |
|---|---|---|
| Couleurs écrites en dur (`text-[#277475]`, `bg-[#d4af37]`…) | environ 200 lignes dans 25 fichiers | Changer une couleur de marque, c'est modifier 25 fichiers. |
| Police de titre posée en `style={{ fontFamily: "Playfair Display, serif" }}` | 59 occurrences dans 16 fichiers | Contourne la police optimisée chargée par `next/font`. |
| `tailwind.config.ts` n'est pas chargé | Le projet est en Tailwind v4 et `globals.css` n'a pas de directive `@config` | Les classes `font-heading` et `font-body` n'existent pas ; `font-body` sur `<body>` est sans effet. Le fichier duplique en plus les animations de `globals.css`. |
| Variables de couleur incohérentes | `--primary`, `--secondary`, `--accent`, `--muted`, `--border` sont des triplets HSL nus (`142 45% 28%`), consommés tels quels par `@theme inline` ; les autres sont en `oklch(...)` | `bg-primary` et `text-primary` produisent une couleur invalide. Le commentaire annonce `#277475`, la valeur n'y correspond pas. |
| Classes sémantiques presque inutilisées | une trentaine d'usages, surtout dans `components/ui/` | Les composants shadcn (`button`, `card`, `badge`) ne sont pas ceux que les pages utilisent. |
| Décalage sous l'en-tête fixe fait à la main | 12 occurrences de `mt-48`, `mt-32`, `mt-24` | Espacement différent d'une page à l'autre. |
| En-tête de page dupliqué | même bloc (titre en dégradé entre deux icônes) dans `bouquets`, `categories`, `contact`, `panier`, `order-verify` | À extraire. |
| Pages légales | 3 fichiers de 340 à 580 lignes, même mise en page réécrite trois fois | À factoriser. |
| Tout le catalogue est en `"use client"` | `page.tsx`, `bouquets/page.tsx`, `categories/page.tsx` | Aucun contenu produit dans le HTML servi, pas de métadonnées par page. Pénalisant pour une vitrine. |
| Émojis utilisés comme icônes | accueil, menu mobile, catégories rapides | Rendu différent selon l'appareil. |
| Image du bandeau d'accueil servie depuis `images.unsplash.com` | `page.tsx` | Dépendance externe sur l'image la plus visible du site. |

Les deux lignes sur Tailwind se confirment en inspectant le CSS généré : c'est la première tâche d'E2.

## 4. Principes

1. **Les tokens sont la seule source de style.** Aucune couleur hexadécimale, aucun `fontFamily` en ligne dans `src/`, hors `globals.css`.
2. **Migrer d'abord, redessiner ensuite.** La migration vers les tokens se fait à l'identique visuel, sur tous les fichiers, écrans de commande compris. La refonte ne commence qu'après.
3. **Les pages assemblent des composants de base**, elles ne redéfinissent pas boutons, champs ou titres.
4. **Composant serveur par défaut.** `"use client"` seulement là où il y a de l'interaction.
5. **Mobile d'abord**, contrastes au niveau WCAG AA.

## 5. Fondations (E2)

### 5.1 Tokens

Définis dans `globals.css`, bloc `@theme`. `tailwind.config.ts` est supprimé une fois son contenu utile repris.

| Famille | Tokens | Valeur de départ |
|---|---|---|
| Marque | `brand`, `brand-dark`, `brand-soft` | `#277475`, `#1d4f2f`, sarcelle à 10 % |
| Accents | `gold`, `rose` | `#d4af37`, `#e8b4b8` |
| Neutres | `background`, `foreground`, `muted`, `muted-foreground`, `border` | ceux en place, convertis dans un seul format |
| États | `success`, `warning`, `danger` | `green-600`, `amber-700`, `red-600` : les teintes les plus utilisées |
| Typographie | `font-heading`, `font-body` | `var(--font-playfair)`, `var(--font-inter)` |
| Mise en page | `spacing-header` | 12 rem : la place de l'en-tête fixe |
| Forme | `radius-*`, ombres | ceux en place |

Les valeurs de départ sont celles du site actuel : la migration ne doit rien changer à l'écran. Les valeurs de la maquette (§ 6.1) les remplacent ensuite, à un seul endroit, dans la tâche E3-1.

### 5.2 Migration mécanique

| Avant | Après |
|---|---|
| `text-[#277475]`, `bg-[#277475]/10` | `text-brand`, `bg-brand/10` |
| `text-[#d4af37]` | `text-gold` |
| `hover:bg-[#1d4f2f]` | `hover:bg-brand-dark` |
| `style={{ fontFamily: "Playfair Display, serif" }}` | `className="font-heading"` |
| `style={{ background: "linear-gradient(135deg, #277475, #1d4f2f)" }}` | classes utilitaires sur les tokens |

Critère de sortie, vérifiable par recherche :

```bash
grep -rnE '#[0-9a-fA-F]{3,8}\b|fontFamily' apps/client/src --include=*.tsx   # aucun résultat
```

Exception admise : `themeColor` dans `layout.tsx`, qui exige une valeur littérale.

### 5.3 Composants de base

| Composant | Remplace |
|---|---|
| `Button` (variantes : principal, secondaire, discret, lien) | Les boutons écrits à la main dans chaque page. Part de `components/ui/button.tsx`, adapté aux tokens. |
| `Container`, `Section` | Les `container mx-auto px-4` et les marges répétées. |
| `PageShell` | Les 12 `mt-48` / `mt-32` / `mt-24` : il porte une fois pour toutes le décalage sous l'en-tête fixe. |
| `PageHeader` (titre, sous-titre) | Le bloc de titre dupliqué dans cinq pages. |
| `PageBanner` (titre sur fond de marque) | Le bandeau des pages légales et de la page d'annonce. |
| `Field`, `Input`, `Textarea`, `Select` | Les champs de `contact`, `checkout`, `order-verify`, formulaire d'export. |
| `LegalPage` (sommaire ancré + sections) | La structure commune à `cgv`, `livraison`, `politique-de-confidentialite`. |
| `ProductCard` | Révision de l'existant, après extraction du bouton d'achat (E1). |

Chaque composant est introduit dans une PR qui le branche sur au moins une page, à l'identique visuel.

## 6. Direction artistique

**Référence :** maquette « Accueil v3 », projet Claude Design `e7cb9911-3d53-4abd-bea8-c76e2f6d4db9`, fichier `Accueil v3.html` (décision D1). Seul l'accueil est maquetté ; les autres pages se déduisent de son système.

`image-slot.js` est un outil de maquettage (emplacements d'image à remplir) : il n'est pas repris, les images passent par `next/image`.

### 6.1 Système visuel relevé dans la maquette

| Token | Valeur | Usage dans la maquette |
|---|---|---|
| `background` | `#F7F2EC` (ivoire) | Fond de page (décision D7). Les variantes sauge et blanc de la maquette ne sont pas reprises. |
| `surface` | `#FFFFFF` | Cartes, bloc de recherche. |
| `soft` | `#EEE5DA` | Blocs de réassurance, survols. |
| `border` | `#E2D6D1` | Champs. |
| `foreground` | `#1C2B2A` | Texte. |
| `muted-foreground` | `#3F4F4D`, `#5A6866` | Texte secondaire. |
| `brand-dark` | `#1D5C5A` | Titres, liens, bandeau supérieur, bouton contour. |
| `brand` | `#267673` | Boutons pleins, focus. |
| `gold` | `#E7C766` sur fond sombre, `#B88C17` et `#9A7310` sur fond clair | Sur-titres, soulignement de navigation, titres du pied de page. |
| `rose` | `#A23E55`, `#C0566C` | Lien mis en avant, pastille du panier. |
| Police de titre | Playfair Display 400 / 600 | Inchangée. |
| Police de texte | **Jost** 400 / 500 / 600 | Remplace Inter. |
| Rayons | 12 px champs · 16 px cartes · 20 px blocs · pilule pour boutons et recherche | |
| Ombres | Teinte chaude, `rgba(80,40,30,.08)` à `.12` | Cartes au survol, bloc de recherche. |
| Largeur | 1280 px max, marges `clamp(20px, 5vw, 64px)` | |
| Icônes | Lucide | Déjà installé (`lucide-react`). |

Le sarcelle de marque passe de `#277475` à un couple `#267673` / `#1D5C5A`, plus sombre pour les titres. Le dégradé du pied de page est conservé.

### 6.2 Blocs de l'accueil : ce qui entre dans M2

| Bloc de la maquette | M2 (vitrine) | Raison |
|---|---|---|
| Bandeau supérieur (livraison, téléphone) | Oui, texte « Livraison à Djerba » | D6. |
| Logo, barre de recherche | Oui | La recherche pointe vers `/bouquets?search=`. |
| Actions « Ma commande », « Panier » | Avec l'interrupteur | Masquées en mode vitrine, visibles à M3. |
| Action « Compte » | Non | Aucun compte client n'existe dans le projet (D8). |
| Navigation par occasion | Oui, alimentée par les catégories de l'API | « Livraison express » et « Petits prix » n'ont pas de données : absents. |
| Bandeau photo + titre | Oui | En attendant `public/images/hero-boutique.png`, la photo Unsplash d’origine sert de bandeau. |
| Bloc « Que cherchez-vous ? » (occasion, ville, date) | Oui, à droite du bandeau | Demande explicite. L’occasion filtre le catalogue ; la ville reprend les zones de livraison de Djerba (plus la liste Tunis–Bizerte de la maquette) ; ville et date voyagent dans l’URL mais le catalogue ne filtre pas encore dessus (à faire en E3-4 ou E4). |
| Pastilles d'occasions en rond | Oui, catégories de l'API | Demande une photo par catégorie. |
| Grille « Nos bouquets à offrir », 4 colonnes | Oui, bouquets mis en avant | Carte : photo 4/5, nom, prix. |
| Bouton « Ajouter » de la carte | Avec l'interrupteur | `PurchaseAction` (spec mode vitrine). |
| Étiquettes et prix barrés sur les cartes | Non, sauf « Coup de cœur » qui existe | Pas de champ promotion ni disponibilité du jour (D8). |
| Bouquets par couleur | Non | Les bouquets n'ont pas d'attribut couleur (D8). |
| Réassurance, 3 blocs | Oui, textes de la maquette | « Satisfait ou relivré » et « Livraison 7j/7 » sont confirmés (D9) ; à écrire aussi dans les CGV et la page Livraison. |
| « Comment ça marche ? » | Oui, texte adapté | En mode vitrine : choisir, nous contacter, Boura livre. Le texte de la maquette revient à M3. |
| Lettre d'information | Non | D5. |
| Pied de page, 4 colonnes | Oui | « Mentions légales » n'existe pas : page à créer ou lien retiré. Moyens de paiement : masqués en mode vitrine ; à M3, « Paiement à la livraison » et « Virement bancaire » à la place de « Carte bancaire », sous l'intitulé « Moyens de paiement » plutôt que « Paiement sécurisé » (D9). |

### 6.3 Écarts à corriger par rapport à la maquette

- « Partout en Tunisie » apparaît trois fois, et la liste de villes va de Tunis à Bizerte : tout devient Djerba (D6).
- Le prix est affiché « dès 89 DT ». Le site formate aujourd'hui les prix avec `formatPrice` ; garder un seul format.
- Sous 720 px, la maquette masque la barre de recherche sans alternative : prévoir une icône de recherche sur mobile.
- La maquette n'a pas de menu mobile : la navigation défile horizontalement. À confirmer sur un vrai téléphone, sinon reprendre le menu plein écran existant.

## 7. Refonte page par page (E3)

Une PR par ligne, dans cet ordre.

| # | Page | Points d'attention |
|---|---|---|
| 1 | En-tête et pied de page | Transparence sur l'accueil, menu mobile, absence du panier en mode vitrine. |
| 2 | Accueil | Selon la maquette, blocs du § 6.2. Passage en composant serveur ; image du bandeau hébergée localement ; JSON-LD corrigé (E1). |
| 3 | Liste des bouquets | Filtres, tri, défilement infini : comportement inchangé. |
| 4 | Fiche bouquet | Créée dans E1 en version fonctionnelle. Pas de maquette : proposition à valider avant de poursuivre. Galerie, composition, bloc d'annonce, JSON-LD `Product`. |
| 5 | Catégories | Passage en composant serveur. |
| 6 | Contact | Pré-remplissage par `?bouquet=`. |
| 7 | Page d'annonce `/commande-en-ligne` | Textes définitifs. |
| 8 | Pages légales | Bascule sur `LegalPage`. Le texte juridique n'est pas modifié. |
| 9 | Bannière et préférences cookies, états vide / erreur / chargement | Composants transverses, à faire en dernier. |

## 8. Garantir l'absence de régression

| Moyen | Quand |
|---|---|
| Tests de fumée (E0) dans les deux modes de l'interrupteur | À chaque PR |
| Captures avant/après, mobile (390 px) et bureau (1440 px) | À chaque PR ; identiques en E2, validées à l'œil en E3 |
| `build` et `lint` | À chaque PR |
| Navigation au clavier et contraste sur la page modifiée | À chaque PR d'E3 |
| Écrans de commande ouverts une fois, interrupteur à `true` | À la fin d'E2 et à la fin d'E3 |

Le dernier point est celui qui protège la réouverture : il vérifie que les écrans masqués ont suivi les tokens et s'affichent toujours correctement.

## 9. Recette

**Fin d'E2**

- [x] La recherche du § 5.2 ne renvoie rien, hors `themeColor`.
- [x] `tailwind.config.ts` supprimé, `build` vert.
- [x] Captures avant/après identiques sur toutes les pages, écrans de commande compris.
- [x] `bg-primary` et `font-heading` produisent le rendu attendu dans le navigateur.

**Fin d'E3**

- [ ] Chaque page du § 7 validée en mobile et en bureau.
- [ ] Le HTML servi pour `/`, `/bouquets/<slug>` et `/categories` contient le contenu, sans attendre le JavaScript.
- [ ] Chaque page a son titre et sa description.
- [ ] Plus aucun émoji utilisé comme icône.
- [ ] Parcours de commande vérifié, interrupteur à `true` : utilisable, même si pas encore redessiné.
