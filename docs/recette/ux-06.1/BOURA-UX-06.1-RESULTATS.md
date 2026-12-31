# BOURA — UX-06.1 · Résultats de la stabilisation

**Les sept anomalies de code (1 à 4 et 6 à 8) sont corrigées et vérifiées. L'anomalie 5 (références visuelles) attend votre accord. La décision reste NO-GO** jusqu'à la contre-recette UX-06.2.

| | |
|---|---|
| Date | 31 décembre 2026 (UTC) |
| Branche | `fix/ux-06-release-stabilization`, depuis `develop` `35afbeb` |
| Code testé | commit `851d932` |
| Écart avec le candidat audité (`f80a96c`) | les PR 130 (protection de l'API) et 131 (paiements, RIB) sont entrées dans `develop` |
| Environnement | Node 22, pnpm 10, Chromium, PostgreSQL 16, données fictives, envois simulés |
| Non touché | production, variables distantes, messages réels, déploiement |

## 1. Les huit anomalies

| N° | Grav. | Statut | Avant → après |
|---|---|---|---|
| 1 | P1 | **Corrigée** | Fenêtre WhatsApp débordante, bouton hors écran → aucun défilement horizontal à 320, 390, 1440 px |
| 2 | P2 | **Corrigée** | « Une erreur interne est survenue » → message métier, 503, `ORDERING_DISABLED` |
| 3 | P2 | **Corrigée** | Prix 0 listé sous « Moins de 60 DT » → exclu des tranches et de leurs compteurs |
| 4 | P2 | **Corrigée** | Lien sans nom sous 640 px → « Contact » |
| 5 | P2 | **En attente de votre accord** | Références antérieures aux refontes ; aucune n'a été modifiée |
| 6 | P3 | **Corrigée** | « J-10 » à 3,8:1 → 4,9:1 |
| 7 | P3 | **Corrigée** | Liens repérés par la seule couleur → soulignés |
| 8 | P3 | **Corrigée** | Deux `<main>` imbriqués → un seul par écran |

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

## 2. Tests visuels : les 54 échecs

**Aucune référence n'a été modifiée.** J'ai capturé `develop` et la branche dans des copies jetables, puis comparé les images.

- Les 54 échecs (32 en commande ouverte, 22 en vitrine) et les 10 ignorés se reproduisent **à l'identique sur `develop` sans ce lot**.
- Ce lot ne change que trois pages, par le soulignement : CGV, livraison, confidentialité (moins de 0,04 % des pixels).
- La CI n'exécute pas cette suite.
- Les 22 échecs « vitrine » viennent du protocole : `test:visual` ne prévoit que la commande ouverte, et les références n'existent que dans ce mode.

### Inventaire des 16 écrans (mobile et ordinateur)

| Écran | Différence avec la référence | Classement |
|---|---|---|
| Accueil, fiche, panier vide, suivi, 404 | en-tête et logo, prix à trois décimales, moyens de paiement en pied | voulu |
| Catalogue, occasions | filtres, tri, partage (UX-02) | voulu |
| CGV, confidentialité | textes mis à jour, sommaire et raccourcis | voulu |
| Livraison | page refaite (UX-01) | voulu |
| Contact | carte affichée sur accord | voulu |
| Bandeau et préférences de cookies | refus au même niveau que l'accord | voulu |
| Confirmation de commande | page refaite | voulu |
| Panier | prix à trois décimales ; **sur mobile, nom tronqué et prix unitaire sur quatre lignes** | **défaut mineur à corriger**, déjà présent sur `develop` |
| Commande, étape 1 | nouveau parcours « Pour qui » | voulu |
| Commande, étape 2 | **non capturée** : le test cherche d'anciens champs et s'arrête à l'étape 1 | **test périmé** |

Différence d'environnement : le champ date de l'accueil s'affiche `jj/mm/aaaa` sur la référence et `mm/jj/aaaa` ici.

Comparatifs : `visuel-desktop-*.jpg` et `visuel-mobile-*.jpg` (référence à gauche, rendu actuel à droite).

## 3. Contrôles exécutés

| Contrôle | Résultat |
|---|---|
| Lint (trois applications) | réussi, dans les limites d'avertissements |
| TypeScript (site, admin) | réussi |
| Backend avec PostgreSQL | **861 réussis** |
| Migrations, contrat d'API | à jour |
| Admin | **138 réussis** |
| Site, unitaires | **26 réussis** |
| Site, navigateur : commande ouverte, fermée | **90** et **94 réussis** |
| Site : ouverture, API en panne, pré-lancement | **33**, **2** et **25 réussis** |
| Pilote navigateur de l'admin | réussi |
| Builds (API, site, admin) | réussis |
| Tests visuels | **54 échecs**, identiques à `develop` |

Un premier passage du test de pré-lancement a échoué sur des types laissés par mon build local ; après nettoyage des dossiers de build, les 25 tests passent.

### Contrôles rejoués

| ID | Statut | Observation |
|---|---|---|
| M05 | **Réussi** | API complète sur base de test |
| M07 | **Réussi** | Réservation avec article confirmée par un double clic : un seul envoi. Le stock sort au passage en préparation, une seule fois (400 → 395). Lien, copie et message identiques à ceux de l'API |
| C01 | **Réussi** | Accueil, occasion, couleur ; le bouquet sur demande revient quand le filtre est retiré |
| A01 | **Réussi** | Clavier à 320 et 390 px, lien Contact à cinq largeurs |
| A02 | **Réussi** | Zoom équivalent à 200 %, aucun débordement, axe sans violation |
| T01 | **Échoué** | Suites vertes sauf les tests visuels |

## 4. Ce qui reste

1. **Votre accord sur les références visuelles.** Ensuite : les régénérer dans un commit séparé, limiter `test:visual` à la commande ouverte, et mettre à jour le test de commande (étape 2).
2. **Panier mobile :** nom tronqué et prix sur quatre lignes (mode commande, fermé en production). Hors des huit anomalies, non corrigé.
3. **Tri par prix croissant :** un bouquet à 0 reste classé en premier. Non modifié, le cahier ne visant que les budgets.
4. **T05 :** validation par la boutique. **T02 :** appareils réels. **Hébergement :** Netlify, API, Supabase, e-mails.

## 5. Contre-recette UX-06.2

- Rejouer les 31 contrôles sur le commit fusionné, avec M05, M07, C01, A01, A02 et T01 en priorité.
- Essayer « Prévenir sur WhatsApp » sur le téléphone de la fleuriste, sur une prévisualisation.
- Ne prononcer un GO qu'avec une suite visuelle verte et la validation de la boutique.
