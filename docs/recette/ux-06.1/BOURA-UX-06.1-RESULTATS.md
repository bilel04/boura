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

### Poste et CI

Une première comparaison (Ubuntu 24.04) a donné les mêmes dimensions partout, mais 69 images sur 73 différentes au pixel près. **Les références doivent donc venir de la CI**, qui tourne désormais dans l'image figée `mcr.microsoft.com/playwright:v1.63.0-noble`.

### À examiner

- Planches : `candidats/*.jpg`. Les pages longues y sont coupées ; les captures entières vous sont transmises en archive.
- Les photos sont des images de test (logo Boura), pas vos photos.
- Les comparatifs ancien / nouveau restent dans `visuel-*.jpg`.

### Intégration à la CI et validation

1. À chaque mise à jour de la PR, `visual.yml` capture les trois modes et joint les images au résultat (artefact `captures-visuelles`).
2. **Vous examinez ces images** (ou les planches de `candidats/`, produites sur mon poste : même mise en page).
3. Après votre accord, je copie les empreintes de ce passage dans `e2e/validation-visuelle.txt`.
4. `visual-references.yml` refait alors les captures, **exige exactement ces empreintes**, puis commite les références. Au moindre écart, il s'arrête sans rien remplacer.
5. Ensuite, `visual.yml` compare chaque PR à ces références.

Aucune référence n'est remplacée tant que ce fichier n'existe pas.

**Incident signalé :** à la suite de votre premier « Je valide », la CI avait commité 73 références (`b21d0be`). Votre message suivant demandant de ne pas les remplacer, je l'ai annulé (`dce959f`) : les références sont celles d'avant.

## 3. Derniers points traités

### Fiche bouquet sur mobile
- **Barre fixe :** elle n'apparaît plus tant que le prix se trouve à la place qu'elle occuperait. Vérifié au chargement et pendant le défilement à 320, 375, 390, 430 et 768 px.
- **Photo (vitrine seulement) :** sa hauteur s'adapte à l'écran sous 1024 px, pour que le prix tienne sur le premier écran à 320 × 700, 375 × 667, 390 × 844, 430 × 932 et 768 × 900. Sur un petit écran, la photo est donc **recadrée** davantage.
- **Limite :** sous 640 px de haut (320 × 568), le prix reste sous le premier écran ; l'en-tête en occupe déjà la moitié.
- L'aperçu de l'admin suit la même règle.

### Confirmation de commande
- Même présentation que le panier : sous 640 px le total passe sous l'image, et aucun montant ne se coupe avant « TND ». Le panneau de paiement suit la même règle.
- **Tests :** 320, 375, 390, 430 et 768 px.

### Informations manquantes (à me fournir)

Les seules mentions « À compléter » affichées sont à l'article 1 des CGV (`cgv/page.tsx`) :

| N° | Information | Détail |
|---|---|---|
| 1 | Exploitant | nom de la personne titulaire de la patente |
| 2 | Adresse | adresse complète (le texte ajoute déjà « Djerba, Tunisie ») |
| 3 | Matricule fiscal | |
| 4 | N° de patente | |

La page de confidentialité donne « Midoun Center, Midoun » comme adresse du responsable du traitement : vérifiez qu'elle concorde avec la n° 2.

Autres contenus provisoires, **non affichés en production** : les trois offres d'ouverture marquées « Exemple, à confirmer » (`lib/opening-offers.ts`). La relecture juridique des CGV et de la politique de confidentialité reste à faire (`mise-en-ligne.md`).

## 4. Contrôles exécutés

| Contrôle | Résultat |
|---|---|
| Lint, TypeScript (site, admin) | réussis |
| Backend (hors base) | **636 réussis** ; les 240 tests avec PostgreSQL tournent en CI (backend inchangé depuis les 876 réussis) |
| Admin, site (unitaires) | **138** et **27 réussis** |
| Site, navigateur : commande ouverte, fermée | **98** et **104 réussis** |
| Site : ouverture, API en panne, pré-lancement | **33**, **2** et **25 réussis** |
| Captures candidates | 28, 37 et 2, reproduites à l'identique au second passage |

Les tests ignorés par ces suites sont ceux de l'autre mode de commande.

**CI :** la suite vitrine a échoué une fois (`78e4fbe`), puis réussi au passage suivant sans changement de l'application. Le journal m'est inaccessible, je ne sais donc pas quel test a échoué ; les tests ajoutés ont réussi 165 fois de suite sur mon poste. Les échecs apparaissent désormais en annotations.

## 5. Ce qui reste

1. **Votre validation visuelle** des captures de la CI.
2. **Les quatre informations** des CGV.
3. **T05 :** validation par la boutique. **T02 :** appareils réels. **Hébergement :** Netlify, Railway, Supabase, e-mails.
4. UX-06.2 n'est pas lancée.
