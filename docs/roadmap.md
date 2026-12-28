# Roadmap — Site client Boura : vitrine, refonte, puis commande en ligne

| | |
|---|---|
| **Statut** | Validée le 5 octobre 2026 — décisions au § 6 |
| **Périmètre** | `apps/client` principalement, un garde dans `apps/backend` |
| **Date** | 5 octobre 2026 |
| **Documents liés** | [spec-mode-vitrine.md](spec-mode-vitrine.md) · [spec-refonte-design-client.md](spec-refonte-design-client.md) · [todo-refonte-client.md](todo-refonte-client.md) · [spec-catalogue-backend.md](spec-catalogue-backend.md) · [spec-lot1-mise-en-ligne.md](spec-lot1-mise-en-ligne.md) · [spec-lot2-socle.md](spec-lot2-socle.md) · [spec-lot3-commande.md](spec-lot3-commande.md) · [spec-emails.md](spec-emails.md) · [plan-developpement.md](plan-developpement.md) |

## 1. Objectif

1. Le visiteur peut explorer le site et le catalogue, mais ne peut pas commander en ligne : la commande est annoncée « bientôt disponible ».
2. Le style du site client est refondu.
3. Le jour où la commande en ligne ouvre, l'ouverture coûte le moins d'effort possible et ne casse rien.

## 2. Règles qui tiennent toute la roadmap

| Règle | Pourquoi |
|---|---|
| **On masque, on ne supprime pas.** Aucun fichier du parcours de commande n'est supprimé ni réécrit pendant les phases 1 et 2. | C'est ce qui rend la réouverture peu coûteuse. |
| **Un seul interrupteur.** `ORDERING_ENABLED`, lu à un seul endroit côté client et un seul côté backend. | Pas de conditions éparpillées à retrouver plus tard. |
| **Le code masqué reste vivant.** Il continue d'être compilé, linté et testé avec l'interrupteur sur « ouvert ». | Un code caché qui n'est plus exécuté se dégrade sans que personne le voie. |
| **Le style passe par des tokens.** Plus de couleur ni de police écrite en dur dans les composants. | Les pages de commande masquées héritent de la refonte sans qu'on y touche. |
| **Une page par PR**, comparée avant/après. | Une régression se localise en une PR. |

## 3. Phases et jalons

```
Phase 0  E0  Filet de sécurité            ──┐
Phase 1  E1  Mode vitrine                 ──┴─►  Jalon M1 : vitrine en ligne, style actuel
Phase 2  E2  Fondations design            ──┐
         E3  Refonte des pages vitrine    ──┴─►  Jalon M2 : vitrine refondue
Phase 3  E4  Réouverture de la commande   ────►  Jalon M3 : commande en ligne ouverte
Phase 4  E5  Évolutions du catalogue      ────►  au fil de l'eau
```

Ordre : **E0 → E1 → E2 → E3 → E4**, puis E5.

Le mode vitrine passe avant la refonte parce qu'il sort environ 1 850 lignes d'écrans de commande (panier, checkout, confirmation, suivi) du périmètre à redessiner, et qu'il donne un site publiable dès M1. La refonte porte ensuite sur un périmètre plus petit et stable.

## 4. Epics

### E0 — Filet de sécurité

**But :** pouvoir prouver qu'on n'a rien cassé. Aujourd'hui le client n'a aucun test.

- Tests de fumée automatisés sur les routes, jouables dans les deux modes (commande ouverte / fermée).
- Captures d'écran de référence de chaque page avant tout changement.
- `build` et `lint` verts comme condition de fusion.

**Terminé quand :** une commande lance les tests de fumée dans les deux modes et tout passe sur `develop` tel qu'il est aujourd'hui.

### E1 — Mode vitrine

**But :** fermer la commande en ligne sans rien supprimer, et annoncer son arrivée.
**Spec :** [spec-mode-vitrine.md](spec-mode-vitrine.md)

- Interrupteur `ORDERING_ENABLED` côté client et côté backend.
- Panier, bouton « Ajouter au panier », checkout, suivi de commande : masqués ou redirigés vers une page d'annonce.
- Limitation de débit réactivée : le formulaire de contact est public dès M1.
- `POST /orders` public refusé par le backend quand la commande est fermée.
- Page d'annonce « Commande en ligne bientôt disponible » avec les moyens de commander autrement (téléphone, formulaire de contact, réseaux).
- Page de détail d'un bouquet : elle n'existe pas aujourd'hui, les cartes produit mènent à une 404.
- Corrections des liens morts et des contenus trompeurs relevés pendant l'audit.

**Terminé quand :** interrupteur fermé, aucun chemin ne mène à une commande, par l'interface comme par l'API ; interrupteur ouvert, le parcours actuel fonctionne à l'identique.

### E2 — Fondations design

**But :** rendre la refonte possible sans toucher 25 fichiers à chaque changement de couleur.
**Spec :** [spec-refonte-design-client.md](spec-refonte-design-client.md) § 3 à § 5

- Tokens de couleur, typographie, rayons et espacements réparés et centralisés.
- Migration mécanique des valeurs en dur vers les tokens, **sur tous les fichiers, y compris les pages de commande masquées**, sans changement visuel.
- Composants de base partagés (bouton, conteneur, en-tête de page, champ de formulaire, carte).

**Terminé quand :** plus aucune couleur hexadécimale ni `fontFamily` en ligne dans `src/`, et les captures avant/après sont identiques.

### E3 — Refonte des pages vitrine

**But :** appliquer la nouvelle direction visuelle, page par page.
**Spec :** [spec-refonte-design-client.md](spec-refonte-design-client.md) § 6 à § 8

Ordre : en-tête et pied de page → accueil → liste des bouquets → détail d'un bouquet → catégories → contact → page d'annonce → pages légales.

**Terminé quand :** chaque page vitrine est validée visuellement en mobile et en bureau, et les tests de fumée passent dans les deux modes.

**Référence visuelle :** maquette « Accueil v3 » (voir la spec, § 6). Les autres pages n'ont pas de maquette : elles se déduisent du système de l'accueil, la fiche bouquet en premier.

### E4 — Réouverture de la commande en ligne

**But :** ouvrir la commande.
**Spec :** [spec-mode-vitrine.md](spec-mode-vitrine.md) § 8

- Prérequis de sécurité côté backend (voir § 5).
- Mise au style des quatre écrans de commande avec les composants de base d'E2.
- Relecture juridique des CGV.
- Bascule de l'interrupteur, redéploiement, commande de test de bout en bout.

**Terminé quand :** une commande réelle passe de la carte produit à l'e-mail de confirmation en production.

### E5 — Évolutions du catalogue (après M3)

**But :** les blocs de la maquette qui demandent des données ou des fonctions nouvelles (décision D8). Chacun est indépendant et touche le backend, l'admin et le client.

- Recherche guidée : occasion, zone de Djerba, date de livraison. *En partie faite : le bloc est sur l'accueil, seule l'occasion filtre.*
- ~~Attribut couleur sur les bouquets et filtre par couleur.~~ *Fait (EC8, couleurs gérées depuis l'admin).*
- ~~Promotions : prix barré, étiquettes (« Nouveau », « Livrable aujourd'hui », « Vase offert »).~~ *Fait (EC5 et EC7).*
- Lettre d'information, avec consentement et mise à jour de la politique de confidentialité.
- Compte client.

À spécifier un par un le moment venu ; l'ordre ci-dessus va du moins coûteux au plus coûteux.

## 5. Ce que la réouverture coûtera vraiment

La bascule elle-même tient en deux variables d'environnement et un redéploiement. Trois travaux restent toutefois à faire avant, et ils sont inscrits dans E4 pour ne pas être découverts le jour J :

| Travail | Détail |
|---|---|
| **Prix recalculés par le serveur** | `OrdersService.create` calcule aujourd'hui le total à partir du `unitPrice` envoyé par le navigateur. Un client peut donc commander au prix qu'il veut. À corriger avant toute ouverture. |
| **CSRF / `SameSite`** | Voir `todo.md` à la racine. La limitation de débit, elle, est avancée à E1. |
| **Style des écrans de commande** | Ils auront suivi les tokens (E2) mais pas la refonte des mises en page (E3). Effort réduit si E2 est fait correctement. |

## 6. Décisions

Le site n'a jamais été en production : M1 sera sa première mise en ligne. Aucune commande, aucun e-mail client et aucune URL indexée ne sont à préserver.

### Prises

| # | Décision | Retenu |
|---|---|---|
| D1 | Direction artistique | Maquette **« Accueil v3 »** du projet Claude Design. Détail et écarts dans la [spec de refonte](spec-refonte-design-client.md), § 6. |
| D2 | Mécanisme de l'interrupteur | Variable d'environnement. Un réglage depuis l'admin n'épargnerait qu'un redéploiement, pour une opération qui n'aura lieu qu'une fois. |
| D3 | Moyens de commande pendant la fermeture | Téléphone, WhatsApp, formulaire de contact pré-rempli, Instagram. Le `+216 27 273 760` est le vrai numéro. |
| D4 | Pages de suivi de commande | Fermées comme le panier et le checkout, puisqu'aucune commande en ligne n'existe. |
| D5 | Collecte d'e-mails « prévenez-moi » et lettre d'information | Hors périmètre jusqu'à M3. |
| D6 | Zone de livraison | **Djerba.** Tous les textes « partout en Tunisie » sont à corriger, maquette comprise. |

| # | Décision | Retenu |
|---|---|---|
| D7 | Fond de page | Ivoire. |
| D8 | Blocs de la maquette sans données derrière : recherche guidée (occasion, ville, date), filtre par couleur, prix barrés, étiquettes « Livrable aujourd'hui » / « Vase offert », espace « Compte », lettre d'information. | Absents de M2. À faire après M3 : epic E5. |
| D9 | Engagements commerciaux affichés | « Satisfait ou relivré » et « Livraison 7j/7 » sont réels et affichés ; ils doivent figurer dans les CGV et la page Livraison. « Carte bancaire » est retirée. Remplacée par « Virement bancaire », l'autre moyen de paiement prévu par le checkout avec le paiement à la livraison. |

## 7. Suivi

| Epic | Statut | Branche |
|---|---|---|
| E0 Filet de sécurité | Fait, fusionné dans `develop` | `chore/client-smoke-tests` |
| E1 Mode vitrine | Fusionné dans `develop` ; restent la limitation de débit et la recette manuelle | `feature/mode-vitrine` |
| E2 Fondations design | Fait, fusionné dans `develop` | `feature/design-fondations` |
| E3 Refonte des pages vitrine | En cours : tokens, en-tête, pied de page, accueil, liste des bouquets et catégories faits ; restent la fiche bouquet, le contact, la page d'annonce, les pages légales, les cookies et la recette | `feature/refonte-<page>` (une par page) |
| E4 Réouverture de la commande | À faire | `feature/reouverture-commande` |
| E5 Évolutions du catalogue | Largement livré en avance, hors de cette feuille de route, par les epics EC1 à EC8 de la [spec du catalogue](spec-catalogue-backend.md) : promotions et étiquettes, filtre par couleur, « Livrable aujourd'hui », facettes, tri par popularité. Restent la recherche guidée (le bloc de l'accueil existe, seule l'occasion filtre), la lettre d'information et le compte client. | `feature/*` (voir la spec du catalogue) |

Le détail tâche par tâche est dans [todo-refonte-client.md](todo-refonte-client.md).
