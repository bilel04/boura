# BOURA — UX-06.1 · Résultats de la stabilisation

**Les neuf anomalies de code (1 à 4 et 6 à 10) sont corrigées et vérifiées. L'anomalie 5 (références visuelles) attend votre validation des captures candidates. La décision reste NO-GO** jusqu'à la contre-recette UX-06.2.

| | |
|---|---|
| Dates | 31 décembre 2026 (UTC) |
| Branche | `fix/ux-06-release-stabilization`, PR 132 vers `develop` |
| Environnement | Node 22, pnpm 10, Chromium, PostgreSQL 16, données fictives, envois simulés |
| Non touché | production, variables distantes, messages réels, déploiement, fusion |

## 1. Les dix anomalies

| N° | Grav. | Statut | Avant → après |
|---|---|---|---|
| 1 | P1 | **Corrigée, validée** | Fenêtre WhatsApp débordante → aucun défilement horizontal à 320, 390, 1440 px |
| 2 | P2 | **Corrigée, validée** | « Une erreur interne est survenue » → message métier, 503, `ORDERING_DISABLED` |
| 3 | P2 | **Corrigée, validée** | Prix 0 listé sous « Moins de 60 DT » → exclu des tranches et de leurs compteurs |
| 4 | P2 | **Corrigée, validée** | Lien sans nom sous 640 px → « Contact » |
| 5 | P2 | **En attente de validation** | Suites par mode et captures candidates prêtes ; aucune référence remplacée |
| 6 | P3 | **Corrigée, validée** | « J-10 » à 3,8:1 → 4,9:1 |
| 7 | P3 | **Corrigée, validée** | Liens repérés par la seule couleur → soulignés |
| 8 | P3 | **Corrigée, validée** | Deux `<main>` imbriqués → un seul par écran, accueil et 404 de l'admin compris |
| 9 | — | **Corrigée** | Prix 0 en tête du tri croissant → prix sur demande à la fin dans les deux sens |
| 10 | — | **Corrigée** | Panier mobile : nom tronqué, prix sur quatre lignes → nom entier, montants d'un bloc |

« Validée » : correction que vous avez approuvée.

## 1 bis. Détail

### 1 · Fenêtre WhatsApp
- **Cause :** la grille de la fenêtre s'élargissait au jeton de 64 caractères, sans point de coupure.
- **Correction :** colonne bornée (`minmax(0,1fr)`) et `wrap-anywhere` sur le texte. La chaîne n'est pas modifiée.
- **Fichier :** `CustomerMessage.tsx`.
- **Test :** scénario ajouté au pilote navigateur de la CI (jeton long, trois largeurs, clavier, copie, lien). Il **échoue sans le correctif** et passe avec.
- **Comparatif :** `whatsapp-avant-apres.png`.

### 2 · Refus de commande
- **Cause :** le filtre global remplaçait tout message dès le statut 500.
- **Correction :** une exception dédiée, `OrderingDisabledException`, reconnue par son type. Toute autre 500 ou 503 reste masquée.
- **Fichiers :** `ordering-enabled.guard.ts`, `global-exception.filter.ts`.
- **Tests :** `ordering-closed.postgres.spec.ts` (API complète : statut, message, aucune commande, aucun mouvement de stock, aucune tâche d'envoi) et deux cas dans `global-exception.filter.spec.ts`.

### 3 · Prix sur demande
- **Cause :** un prix absent était déjà exclu, mais le prix **0**, affiché « Prix sur demande », passait le filtre.
- **Correction :** `budgetPriceSql` traite 0 comme inconnu, pour la liste et les compteurs. Les frais de livraison et les données enregistrées ne changent pas.
- **Fichiers :** `effective-price.ts`, `bouquets.service.ts`.
- **Tests :** `budget.postgres.spec.ts` (sans prix, 0, 40, 60, 120, promotion ; occasion et couleur). Cinq attentes SQL de `bouquets.query.spec.ts` ont été mises à jour, car la requête change volontairement.

### 4, 6, 7 · Site
- `header.tsx` : `aria-label="Contact"`, vérifié par rôle et nom à 320, 390, 639, 640 et 1440 px.
- `opening-bar.tsx`, `theme.css` : nouvelle teinte `gold-pale` (`#f7e3a1`), réservée au fond rose.
- `cgv/page.tsx`, `livraison/page.tsx`, `shop-contact.tsx` : soulignement permanent. Le dernier fichier sert aussi à la page de confidentialité.
- **Vérification :** axe (WCAG 2 A et AA) sans violation sur l'accueil, CGV, livraison, fiche et contact à 390, 640 et 1440 px.

### 8 · Repères principaux
- **Correction :** le conteneur commun de l'admin n'est plus un `<main>` ; chaque écran porte le sien. J'en ai ajouté aux écrans qui en dépendaient : réglages, confirmation de pré-commande, chargements et erreurs.
- Sur la confirmation de pré-commande, le repère englobe aussi le titre, comme avant.
- **Vérification :** 16 écrans, erreurs, chargements, connexion et fenêtre ouverte puis fermée : un seul repère, aucune imbrication.

### 9 · Tri des prix sur demande
- **Cause :** le tri rangeait les prix absents à la fin, mais traitait 0 comme le prix le plus bas.
- **Correction :** les tris du catalogue public utilisent la même règle que les budgets (`budgetPriceSql`). Le prix affiché et les promotions ne changent pas. La liste de l'admin n'est pas modifiée.
- **Fichier :** `bouquets.service.ts`.
- **Tests :** `budget.postgres.spec.ts` (sans prix, 0, prix connus, promotion ; deux sens, pagination par deux, occasion et couleur, budget). Une attente SQL de `bouquets.query.spec.ts` est mise à jour.

### 10 · Panier mobile
- **Cause :** image, nom, prix et total se partageaient une seule ligne.
- **Correction :** sous 768 px, le total et les commandes passent sous l'image. Le nom revient à la ligne, les montants ne se coupent plus (trois décimales conservées). Le bouton de suppression a un nom et une cible de 44 px.
- **Fichier :** `(commande)/panier/page.tsx`.
- **Tests :** `order-flow.spec.ts` à 320, 375 et 430 px.

## 2. Tests visuels

### Trois suites distinctes

| Commande | Mode | Références |
|---|---|---|
| `test:visual:open` | commande ouverte | `e2e/__screenshots__/open/` (anciennes références, déplacées sans modification) |
| `test:visual:closed` | vitrine | aucune pour l'instant |
| `test:visual:coming-soon` | pré-lancement | aucune pour l'instant |
| `test:visual` | les trois à la suite | |
| `test:visual:candidates` | les trois, dans `e2e/.candidates` | références intactes |

- Une référence ne s'écrit plus parce qu'elle manque, seulement sur demande.
- Stabilisé : langue française, fuseau `Africa/Tunis`, date fixée au 15 décembre 2026, année du pied de page, dimensions, données simulées.
- Le test de commande suit le parcours actuel en quatre étapes ; les quatre sont capturées.
- **Aucun seuil de tolérance modifié, aucun test désactivé.**

### Statut

| Vérification | Résultat |
|---|---|
| Captures candidates | vitrine 28, commande ouverte 37, pré-lancement 2 |
| Reproductibilité locale | trois comparaisons successives sans un seul écart |
| Comparaison aux références | **en échec tant que vous n'avez pas validé** : en commande ouverte, les références sont antérieures aux refontes ; les deux autres modes n'en ont pas |

### Écarts entre un poste et la CI

Comparaison des 73 captures entre ce poste et la CI (Ubuntu 24.04), par empreinte :

- **mêmes dimensions partout** : la mise en page est identique ;
- **4 images identiques, 69 différentes au pixel près**, à taille égale. La cause probable est le rendu du texte ; je n'ai pas pu ouvrir les images de la CI pour le confirmer.

Conséquence : des références produites sur un poste échoueraient en CI. **Elles doivent venir de la CI.** La CI est reproductible d'un passage à l'autre.

**Blocage :** le réseau de cette session n'autorise pas le téléchargement des images de la CI (`*.blob.core.windows.net`). Après votre validation, deux voies : autoriser cet hôte, ou lancer un flux qui commite les références depuis la CI.

### À examiner

- Planches : `candidats/*.jpg`. Les pages longues y sont coupées ; les captures entières vous sont transmises en archive.
- Les photos sont des images de test (logo Boura), pas vos photos.
- Les comparatifs ancien / nouveau restent dans `visuel-*.jpg`.

### Observations sur les captures (non corrigées)

1. **CGV : « [À compléter] » est affiché** pour l'exploitant, l'adresse, le matricule fiscal et le numéro de patente. **À renseigner avant l'ouverture.**
2. **Fiche sur mobile (390 × 844) :** au chargement, la barre « Demander sur WhatsApp / Appeler » masque le prix.
3. **Confirmation de commande sur mobile** (mode commande) : des montants se coupent avant « TND », comme le faisait le panier.

### Intégration à la CI

- Nouveau flux `.github/workflows/visual.yml`, sur les PR qui touchent le site, séparé des tests fonctionnels.
- **Aujourd'hui :** capture des trois modes, second passage comparé au premier, images jointes au résultat. Il mesure la stabilité, pas la régression.
- **Après validation :** les références sont produites par la CI (Ubuntu 24.04), commitées, et le flux compare à ces références. La CI devient la machine de référence ; un écart local n'est alors qu'indicatif.
- Durée : environ 2 minutes de tests en local, plus les trois compilations.

## 3. Contrôles exécutés

| Contrôle | Résultat |
|---|---|
| Lint, TypeScript (site, admin) | réussis |
| Backend avec PostgreSQL | **876 réussis** |
| Admin | **138 réussis** |
| Site, unitaires | **27 réussis** |
| Site, navigateur : commande ouverte, fermée | **93** et **94 réussis** |
| Site : ouverture, API en panne, pré-lancement | **33**, **2** et **25 réussis** |
| Pile locale complète : C01, A01, A02, M07, message WhatsApp, repères | réussis |

Les tests ignorés par ces suites sont ceux de l'autre mode de commande. Le pilote navigateur de l'admin a été relancé après la dernière modification de l'admin, puis par la CI.

## 4. Ce qui reste

1. **Votre validation visuelle** des captures candidates.
2. **CGV :** les quatre mentions à compléter.
3. **T05 :** validation par la boutique. **T02 :** appareils réels. **Hébergement :** Netlify, Railway, Supabase, e-mails.
4. UX-06.2 n'est pas lancée.
