# BOURA — UX-06 · Résultats de la recette avant ouverture

## Décision : **NO-GO**, ouverture à reporter

La vitrine fonctionne et les ventes en ligne sont bien fermées. Aucun défaut P0 n'a été trouvé. L'ouverture reste bloquée par les critères du document :

- un défaut **majeur (P1)** dans l'administration ;
- deux contrôles bloquants en échec sur un point précis (**M05**, **C01**) ;
- la suite de **tests visuels en échec** (T01) ;
- la **validation par la boutique** non faite (T05).

Les corrections à faire sont courtes. Aucune n'a été appliquée : j'attends votre validation.

## 1. Candidat et environnement

| | |
|---|---|
| Date | 31 décembre 2026 (UTC) |
| Candidat | `develop` @ `f80a96c`, contenu identique à `76c125c` (même arbre Git), sur lequel les tests ont tourné |
| UX-01 à UX-05 | présents (PR 125 à 129 fusionnées) |
| Écart avec `main` (`0e37458`) | plus de 330 fichiers : tout ce que `develop` n'a pas encore livré |
| Outils | Node 22.24.0, pnpm 10.33.0, Chromium (Playwright), PostgreSQL 16 |
| CI sur `f80a96c` | réussie |
| Pile locale | API réelle + base jetable ; site compilé en mode A (affiche) et B (vitrine) ; admin compilé |
| Simulé | stockage des photos et envoi des e-mails (faux services locaux), pannes réseau |
| Jamais touché | production, variables distantes, vrais messages, déploiement |

**Limites :** un seul moteur de navigateur (Chromium), aucun appareil réel. Netlify, Railway, Supabase et Resend n'ont pas été essayés.

## 2. Suites automatiques

| Suite | Résultat |
|---|---|
| Lint (les trois applications) | réussi, dans les limites d'avertissements |
| TypeScript (site, admin) | réussi |
| Contrat d'API, migrations | à jour |
| Backend (avec PostgreSQL) | **843 réussis** |
| Admin | **136 réussis** |
| Site, unitaires | **26 réussis** |
| Site, navigateur (commande ouverte, fermée, ouverture, API en panne, pré-lancement) | **244 réussis**, 49 ignorés selon le mode |
| Site, **tests visuels** | **0 réussi, 54 échoués**, 10 ignorés |
| Builds de production (API, site A et B, admin) | réussis |
| Pilote commandes de l'admin | exécuté par la CI (réussie), pas relancé en local |

Les captures de référence datent du **11 décembre 2026**, avant UX-01. Elles ne peuvent ni valider ni invalider l'interface actuelle. Elles n'ont pas été régénérées.

## 3. Les 31 contrôles

**25 réussis · 4 échoués · 2 non exécutés ou incomplets**

« Nav. » = observé dans un navigateur sur la pile locale. « API » = appel direct.

| ID | Niv. | Statut | Résultat observé | Preuve |
|---|---|---|---|---|
| M01 | B | Réussi | En A : racine, fiche et `/panier` affichent l'affiche (200, sans redirection), sans catalogue, images et styles chargés (Nav.) | `M01-*` |
| M02 | B | Réussi | API des coordonnées coupée : numéros et réseaux de repli présents, aucune animation en mouvement réduit (Nav.) | `M02-*` |
| M03 | B | Réussi | Même origine, après l'affiche : accueil et fiche visibles, `/panier` et `/checkout/` mènent à `/commande-en-ligne` (Nav.) | `M03-*` |
| M04 | B | Réussi | 11 pages : aucun panier, paiement ni suivi proposé ; aucune écriture envoyée (Nav.) | `M04-*` |
| M05 | B | **Échoué** | `POST /orders` : 503, ni commande, ni mouvement de stock, ni e-mail. Mais le message reçu est « Une erreur interne est survenue », pas le refus métier (API) | — |
| M06 | B | Réussi | Lien de suivi valide et recherche par e-mail fonctionnent ; jeton faux, numéro inconnu et mauvais e-mail ne divulguent rien (Nav.) | `M06-*` |
| M07 | B | Réussi | Réservation et vente sur place créées, stock décompté, un seul envoi au double clic, rôle fleuriste refusé pour la réservation. La confirmation de la réservation avec articles n'a pas été jouée. **Voir anomalie 1** | `M07-*` |
| C01 | B | **Échoué** | Occasion et budget filtrent correctement les prix connus, mais un bouquet « Prix sur demande » apparaît sous « Moins de 60 DT » (Nav.) | `C02-sur-mesure-ete` |
| C02 | B | Réussi | Promotion, sans prix, sans photo, rupture, sur commande, retiré : états justes, aucun « 0,000 TND » (Nav.) | `C02-*` |
| C03 | B | Réussi | Numéros, messages avec accents et « & », prix et lien public corrects ; sujet du formulaire prérempli ; rien envoyé | — |
| C04 | B | Réussi | Frais et coordonnées concordants ; après échec du formulaire, texte conservé et WhatsApp proposé ; tarifs indisponibles annoncés si l'API tombe. Un jour fermé n'est signalé que par la mention générale des horaires | `C04-*` |
| C05 | S | Réussi | Barre d'action sans doublon dans les deux sens, masquée au pied de page et pendant le consentement | `C05-*` |
| K01 | B | Réussi | Deux filtres + tri, lot suivant, 15ᵉ bouquet, retour : même adresse, même position, bouquet visible ; lien partagé restitué en session vierge | `K01-*` |
| K02 | B | Réussi | Anciennes adresses, recherche, occasion vide et inconnue : titres, destinations et alternatives adaptés | `K02-*` |
| K03 | S | Réussi | Hors ligne et erreur 500 : éléments conservés, reprise sans doublon (« Réessayer » après les tentatives automatiques) | `K03-*` |
| A01 | B | Réussi | À 320 et 390 px : dernière occasion atteinte au clavier avec focus visible, recherche, appel et WhatsApp accessibles, aucun débordement | `A01-*` |
| A02 | S | **Échoué** | Sommaires, ancres et zoom 200 % corrects. Défauts de contraste, de liens et de libellé (anomalies 4, 6, 7) | `A02-*` |
| A03 | B | Réussi | Aucune requête de mesure avant accord ni après refus ; chargée après accord ; aucune après retrait et rechargement | — |
| A04 | B | Réussi | Lien valide téléchargé, incomplet et expiré expliqués, panne puis réessai réussi, jeton retiré de l'adresse | `A04-*` |
| A05 | S | Réussi | Bouquet retiré, adresse inconnue et API arrêtée ont chacun leur message et une solution | `A05-*` |
| D01 | B | Réussi | Croix, Échap, clic extérieur, retour et rechargement protégés ; aucune alerte sur formulaire intact | `D01-*` |
| D02 | B | Réussi | Échec puis relance sans perte ni doublon ; changement de lien confirmé. L'ancienne adresse répond « Occasion introuvable » avec des alternatives | `D02-*` |
| D03 | B | Réussi | Carte et fiche, mobile et ordinateur, mêmes textes et cadres que la vitrine ; aucune écriture ; `/preview` protégé. Aperçu d'une saisie non enregistrée couvert par les tests, pas rejoué ici | `D03-*` |
| D04 | B | Réussi | 0, 7,50 et 7,500 acceptés ; 7,501 refusé sans arrondi ; zone désactivée absente du site | `D04-*` |
| D05 | B | Réussi | Liens « Tester » conformes (non ouverts), abandon sans effet, propagation après enregistrement. L'en-tête rendu par le serveur peut garder l'ancien numéro 5 minutes (cache) | `D05-*` |
| D06 | S | Réussi | Compteurs égaux aux listes, actualisés après correction ; prix sur demande en simple information | `D06-*` |
| T01 | B | **Échoué** | CI et suites vertes, sauf les tests visuels. Aucune erreur de console ni d'hydratation sur les pages parcourues | — |
| T02 | S | **Incomplet** | 320, 390, 768, 1024, 1440 px et paysage : aucun débordement (émulation). Safari iOS, Chrome Android, navigateur Instagram et clavier virtuel **non testés** | `T02-*` |
| T03 | S | Réussi | Titres, adresses canoniques, aperçu social, robots, plan du site et 404 corrects en B ; en A, seul l'accueil est indexable | — |
| T04 | S | Réussi | Mesures de laboratoire ci-dessous | — |
| T05 | B | **Non exécuté** | Contacts, horaires, prix, zones et visuels à confirmer par la boutique. Personne n'a été contacté | — |

**T04** (Chromium local, cache désactivé ; « lent » = 400 ms, 400 kbit/s, processeur ÷4 ; ce ne sont pas des données réelles) :

| Page | LCP rapide / lent | CLS | JavaScript |
|---|---|---|---|
| Accueil | 0,23 s / 2,80 s | ≤ 0,014 | 241 ko |
| Catalogue | 0,55 s / 3,28 s | ≤ 0,004 | ~260 ko |
| Fiche | 0,14 s / 2,86 s | ≤ 0,001 | 244 ko |

**Fiche 11 (affiche) :** validée par M01 à M03. En mode A, les liens d'export de données et de suivi de commande affichent l'affiche : ils sont inutilisables tant qu'elle est en place.

## 4. Anomalies

### 1 · P1 — « Ouvrir WhatsApp » hors écran dans l'administration

- **Reproduire :** créer une réservation, ouvrir la commande, « Prévenir sur WhatsApp ».
- **Observé :** contenu de 681 px dans une fenêtre de 480 px (ordinateur) ou 358 px (mobile). Le bouton n'est atteignable qu'en faisant défiler la fenêtre horizontalement.
- **Cause :** le jeton de suivi, long et insécable.
- **Code :** `apps/admin/src/components/shared/Order/CustomerMessage.tsx:73` et `:103`. Fichier identique sur `main`, donc déjà en production.
- **Correction :** `min-w-0` sur le contenu de la fenêtre et `wrap-anywhere` sur le texte.
- **Preuve :** `M07-message-whatsapp-390.png`, `-1440.png`.

### 2 · P2 — Le refus de commande est masqué (M05)

- **Reproduire :** `POST /api/orders` avec `ORDERING_ENABLED=false`.
- **Cause :** toute réponse ≥ 500 est remplacée par un message générique.
- **Code :** `apps/backend/src/common/global-exception.filter.ts:44-60`, contre `common/ordering-enabled.guard.ts`.
- **Correction :** laisser passer le message de ce refus précis, et le tester au niveau HTTP.

### 3 · P2 — Prix sur demande classé « Moins de 60 DT » (C01)

- **Reproduire :** accueil, budget « Moins de 60 ».
- **Cause :** le prix inconnu vaut 0 dans le filtre et dans le compteur.
- **Code :** `apps/backend/src/bouquets/effective-price.ts:28-45`.
- **Correction :** exclure le prix 0 des tranches de budget. C'est un choix métier : **à valider**.

### 4 · P2 — Lien « Contact » sans nom sur mobile

- **Reproduire :** toute page sous 640 px, avec un lecteur d'écran.
- **Cause :** le texte est masqué et le lien n'a pas d'`aria-label`.
- **Code :** `apps/client/src/components/layout/header.tsx:78-81`.
- **Correction :** `aria-label="Contact"`.

### 5 · P2 — Références visuelles périmées

- **Code :** `apps/client/e2e/__screenshots__/` (11 décembre).
- **Correction :** relire les écrans actuels, puis régénérer les références avec votre accord.

### 6 · P3 — Contraste du « J-10 »

3,8:1 au lieu de 4,5:1. `apps/client/src/components/layout/opening-bar.tsx:68`. Disparaît après l'ouverture de Houmt Souk.

### 7 · P3 — Liens des textes légaux repérables par la seule couleur

`apps/client/src/app/livraison/page.tsx:342` et la page CGV. Les souligner en permanence.

### 8 · P3 — Deux balises `<main>` imbriquées dans l'admin

`apps/admin/src/components/shared/Providers.tsx:24` et les vues, par exemple `Zones/ZonesView.tsx:39`.

### Recommandations facultatives

- Réduire le LCP en réseau lent (au-dessus de 2,5 s).
- Passer `/order-verify` et `/order-confirmation` en `noindex` (déjà exclus par `robots.txt`).

## 5. Corrections indispensables avant ouverture

1. Anomalie 1 (fenêtre WhatsApp).
2. Anomalie 2 (message de refus), ou accepter explicitement l'écart.
3. Anomalie 3 (budget), après votre décision.
4. Anomalie 5 (références visuelles), pour avoir des suites vertes.
5. Validation de la boutique (T05).

L'anomalie 4 tient en une ligne : à corriger dans le même lot.

## 6. Tests manuels restants

- iPhone (Safari), Android (Chrome), navigateur intégré d'Instagram : parcours complet, clavier virtuel, retour arrière.
- Ouverture réelle de WhatsApp et du téléphone depuis ces appareils.
- Sur une prévisualisation protégée : photos réelles (Supabase), e-mails (Resend), en-têtes et cache Netlify.
- Confirmation d'une réservation avec ses articles.

## 7. Mise en production (à faire seulement après un GO et votre accord)

1. Figer le SHA validé et confirmer la branche que déploient Netlify et l'hébergeur de l'API.
2. Sauvegarder la base.
3. Déployer l'**API d'abord**, avec ses migrations, puis l'admin. Laisser `ORDERING_ENABLED=false`.
4. Vérifier l'admin : connexion, tableau de bord, une commande manuelle.
5. Sur Netlify : `COMING_SOON_ENABLED=false`, `NEXT_PUBLIC_ORDERING_ENABLED=false`, puis **nouveau déploiement** (les deux valeurs sont figées à la compilation).
6. Contrôler : accueil, catalogue, une fiche, contact, `/panier` (renvoi), `/sitemap.xml`, `POST /api/orders` → 503.
7. Noter l'identifiant du dernier déploiement avec l'affiche.

## 8. Retour au pré-lancement en cas d'incident

1. Netlify : republier le dernier déploiement avec l'affiche. C'est le plus rapide.
2. Sinon : `COMING_SOON_ENABLED=true`, puis redéployer.
3. Laisser les deux interrupteurs de commande à `false`.
4. Ne toucher ni à la base ni aux commandes : l'admin et l'atelier continuent.
5. Prévenir que les liens directs, d'export et de suivi affichent alors l'affiche.

## Annexe — preuves

Dossier `preuves/` (images réduites en JPEG ; les noms en `.png` cités plus haut y sont en `.jpg`) (données fictives, aucun jeton visible). Les photos de bouquets sont une image de test.
