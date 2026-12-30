# Spec — Ouverture de Boura Houmt Souk

| | |
|---|---|
| **Statut** | À valider (décisions au § 4) |
| **Objectif** | Faire venir les visiteurs de boura.tn à la nouvelle boutique le dimanche 10 janvier 2027 |
| **Périmètre** | `apps/client` surtout ; trois champs dans `apps/backend`, `apps/admin` et `packages/api-types` |
| **Maquettes** | `docs/design/boura-ouverture-houmt-souk/` (dossier local, ignoré par Git) |
| **Documents liés** | [spec-mode-vitrine.md](spec-mode-vitrine.md) · [spec-reglages-admin.md](spec-reglages-admin.md) · [mise-en-ligne.md](mise-en-ligne.md) |
| **Date** | 29 décembre 2026 |

## 1. Besoin

- Boura ouvre une deuxième boutique à la Marina de Houmt Souk. La date prévue est le 10 janvier 2027, **mais elle doit rester modifiable**.
- Les visiteurs arrivent surtout d'Instagram et de Facebook, sur téléphone.
- Aujourd'hui, le site ne connaît pas la date. L'annonce est un texte libre, « Boura 2 ouvre fin décembre », visible sur une seule page.
- boura.tn affiche encore la page de pré-lancement. Le site vitrine ouvre 4 à 5 jours avant la boutique, sans commande en ligne.

### Informations de la boutique

| Champ | Valeur |
|---|---|
| Nom | Boura Houmt Souk |
| Adresse | Boulevard de l'Environnement, Marina Houmt Souk, Djerba, Tunisie |
| Horaires | Lundi – samedi : 10h – 20h ; dimanche : 11h – 17h |
| Téléphone et WhatsApp | +216 27 273 760 (le même qu'à Midoun) |
| Ouverture | Dimanche 10 janvier 2027, de 11h à 17h, heure de Tunis |

## 2. Ce qui est livré

1. Une **date d'ouverture réglable** dans l'admin.
2. Une **barre festive** qui change seule : avant, jour J, après.
3. Une **page de la boutique**, `/houmt-souk`, à partager sur les réseaux.
4. Un **carrousel d'annonces** sur l'accueil.

## 3. Hors périmètre

| Sujet | Raison |
|---|---|
| Commande en ligne, retrait à Houmt Souk | Pas avant février 2027, date non fixée. Voir la règle à respecter au § 9 |
| Refonte de l'en-tête et de la photo d'accueil | Les maquettes montrent un en-tête simplifié (menu, logo centré) et une autre photo. Ils servent de décor : ceux du site restent en place |
| Fenêtre modale, compte à rebours à la seconde | Écartés |
| Offres modifiables depuis l'admin | Aucune offre n'est décidée. Elles sont dans le code, voir DO2 |
| Visuels Instagram | Déjà prêts dans `05-instagram/` ; aucun code |

## 4. Décisions

Proposées ici, à valider avant de développer. DO1 et DO3 s'écartent du prompt joint aux maquettes.

| # | Question | Choix proposé |
|---|---|---|
| **DO1** | Où vivent la date et les coordonnées ? | **Dans l'admin**, avec les autres informations de la boutique. Le prompt demandait un fichier de configuration et de ne pas toucher à l'API ni à l'admin ; reporter l'ouverture demanderait alors un développeur et une mise en ligne |
| **DO2** | Où vivent les offres ? | Dans un fichier typé du site client, avec `confirmed: false`. Confirmer une offre demande une mise en ligne |
| **DO3** | Où s'affiche la barre ? | **Complète sur l'accueil, allégée ailleurs.** Sur mobile, elle mesure environ 260 px : elle repousserait le contenu de chaque page. Absente de `/houmt-souk` (comme sur la maquette) et du parcours de commande |
| **DO4** | Jusqu'à quand dit-on « Nouvelle boutique » ? | **21 jours** après l'ouverture, soit jusqu'au 31 janvier inclus. Puis la barre disparaît seule |
| **DO5** | Comment tout masquer en cas de problème ? | La case existante « Proposer cette boutique sur le site ». Décochée : ni barre, ni carrousel, ni page |
| **DO6** | Adresse de la page ? | `/houmt-souk`, courte à dicter et à écrire en story |
| **DO7** | Quelle carte ? | Le composant de la page Contact, qui ne charge Google qu'après un clic. La politique de confidentialité reste exacte |
| **DO8** | Que devient « Boura 2 » ? | Remplacé partout par « Boura Houmt Souk ». Le champ « Annonce Boura 2 » est retiré |
| **DO9** | Quand déclarer la boutique aux moteurs de recherche ? | À partir de l'ouverture. Avant, elle passerait pour déjà ouverte |

## 5. Règles

### États

Tout se calcule à partir de la date, de l'heure d'ouverture et de l'heure de fermeture, **à l'heure de Tunis**, quel que soit le fuseau du visiteur.

| État | Période, avec les valeurs actuelles | Barre complète | Carrousel |
|---|---|---|---|
| `avant` | Jusqu'au 9 janvier inclus | « J-5 » · « Boura Houmt Souk ouvre le dimanche 10 janvier à la Marina » | Oui |
| `jour-j` | Le 10 janvier, de 0h à 17h | « C'est aujourd'hui ! » · « Nous vous attendons jusqu'à 17h » | Oui |
| `apres` | Du 10 janvier à 17h au 31 janvier inclus | « Nouvelle boutique à la Marina Houmt Souk » | Non |
| `fini` | Dès le 1er février | Aucune | Non |

- Le « N » de « J-N » compte des jours de calendrier : J-5 le 5 janvier, J-1 le 9 janvier jusqu'à 23h59.
- Le jour, la date et les heures affichés viennent des réglages. Aucun composant ne contient « dimanche 10 janvier » ou « 17h ».
- La barre allégée tient sur une ligne en ordinateur : le même message, sans grand « J-5 » ni grandes fleurs.
- Bouton dans tous les états : « Découvrir la boutique », vers `/houmt-souk`.

### Affichage juste malgré le cache

L'accueil est calculé à chaque visite, mais d'autres pages, comme Contact, sont préparées à l'avance. Une barre calculée une seule fois y resterait bloquée sur « J-5 ».

1. Le layout lit les informations de la boutique avec `fetchShopInfoCached` (5 minutes) et transmet à l'en-tête la date d'ouverture **et l'heure du calcul**.
2. Le premier rendu du navigateur reprend cette heure : il est identique à celui du serveur, donc sans erreur d'hydratation.
3. Juste après, le navigateur recalcule avec l'heure réelle (`useSyncExternalStore`), puis à chaque changement d'état si la page reste ouverte.

La barre est dans le HTML dès le départ : pas de saut dans le cas courant. Un ajustement reste possible si la page en cache date d'avant un changement d'état. Si l'API ne répond pas, la barre est absente et le reste du site s'affiche.

### Offres

| Offre | Texte | État |
|---|---|---|
| Rose | « Une rose offerte à chaque visiteur le 10 janvier » | Non confirmée |
| Bouquet Marina | « Le bouquet Marina, édition limitée d'ouverture » | Non confirmée |
| Petite attention | « Montrez cette page en boutique : une petite attention vous attend » | Non confirmée |

- Une offre non confirmée n'apparaît **jamais** en production. En développement, elle porte « Exemple, à confirmer ».
- **Tant qu'aucune offre n'est confirmée, le carrousel se réduit à une seule carte**, sans flèches ni points, et la page n'a pas de bloc offre.
- Aucun prix, aucune quantité ni condition inventés.

### Style

- Couleurs et polices : celles du thème actuel, identiques à celles des maquettes. Rien à ajouter au thème.
- La vague sous la barre prend la couleur de fond de l'en-tête réel (crème), et non le blanc des maquettes.
- L'or clair sur le rose est réservé aux grands titres. L'or `#B88C17` ne sert jamais pour du texte.
- Chiffres alignés (`lining-nums`) dans les titres.
- Boutons d'au moins 44 px, focus visible, `prefers-reduced-motion` respecté, aucun débordement à 360, 390, 768 et 1440 px.
- Images à copier dans `apps/client/public/images/ouverture/`, car le dossier des maquettes n'est pas dans Git. Fleurs décoratives avec `alt=""`.
- Une photo ou une information manquante masque son élément : jamais de cadre gris ni de texte entre crochets.

## 6. Epics

| Ordre | Epic | Résultat | Applications | Taille | Dépend de |
|---|---|---|---|---|---|
| 1 | **OH1** Date et états | La date se règle dans l'admin, le site sait où il en est | backend, admin, client | Moyenne | DO1, DO4, DO5 |
| 2 | **OH2** Barre festive | L'ouverture est annoncée sur le site | client | Moyenne | OH1 |
| 3 | **OH3** Page de la boutique | Un lien à partager, avec tout pour venir | client | Moyenne | OH1 |
| 4 | **OH4** Carrousel | Les offres sont mises en avant | client | Moyenne | OH1, OH3 |
| 5 | **OH5** Nettoyage et mise en ligne | Plus de « Boura 2 », vitrine ouverte | toutes | Petite | OH2, OH3 |

**Si le temps manque, OH4 est repoussé en premier.** Sans offre confirmée, il n'affiche qu'une carte qui répète la barre.

Une PR par epic. OH2 et OH3 partent ensemble en production : le bouton de la barre mène à la page.

---

### OH1 — Date et états

**OH1-1 · Régler la date**

> En tant qu'**administrateur**, je veux saisir la date et les heures d'ouverture, afin de reporter l'ouverture sans développeur.

*Travail.* Trois champs dans `shop-info` : `houmtSoukOpeningDate` (`2027-01-10`), `houmtSoukOpeningStart` (`11:00`), `houmtSoukOpeningEnd` (`17:00`). Service, DTO, carte « Boutique de Houmt Souk » des Réglages, puis `pnpm api:types`. Pas de migration : la table `settings` accepte déjà ces clés.

*Critères d'acceptation*
- Les champs utilisent les sélecteurs de date et d'heure du navigateur, avec un libellé et une aide.
- Une date impossible, comme le 31 février, ou une fin avant le début est refusée avec un message clair.
- Un champ vidé reprend sa valeur par défaut, comme les autres champs de la carte.
- Une nouvelle date est visible sur l'accueil et les autres pages en 5 minutes environ, sans mise en ligne.

**OH1-2 · Calculer l'état**

> En tant que **visiteur**, je veux une annonce juste au moment où je la lis, afin de ne pas venir un mauvais jour.

*Travail.* Une fonction pure dans `apps/client/src/lib/opening.ts` : elle reçoit l'heure et les réglages, et rend l'état, le nombre de jours et les textes de date. Le mécanisme du § 5 pour l'afficher. En développement seulement, `?ouverture=avant`, `jour-j`, `apres` ou `fini` force un état.

*Tests.* Le site client n'a pas de tests unitaires. Ajouter un projet `unit` à Playwright, déjà installé, et le lancer dans la CI : aucune dépendance en plus.

| Heure de Tunis | Résultat attendu |
|---|---|
| 5 janvier, 0h00 | `avant`, J-5 |
| 9 janvier, 23h59 | `avant`, J-1 |
| 10 janvier, 0h00 et 16h59 | `jour-j` |
| 10 janvier, 17h00 | `apres` |
| 11 janvier et 31 janvier, 23h59 | `apres` |
| 1er février, 0h00 | `fini` |

*Critères d'acceptation*
- Les mêmes résultats avec un appareil réglé sur Paris, New York ou Tokyo.
- Une ouverture reportée au samedi 16 janvier, de 10h à 20h, change tous les textes.
- Le paramètre `?ouverture=` est sans effet en production.
- Case « Proposer cette boutique » décochée ou API en panne : aucune annonce, aucune erreur.

---

### OH2 — Barre festive

> En tant que **visiteur**, je veux voir dès mon arrivée qu'une boutique ouvre, afin de prévoir ma visite.

*Maquettes.* `01-accueil-retenu/`, trois états, mobile et ordinateur.

*Travail.* Un composant dans l'en-tête, entre « Livraison à Djerba » et le logo : version complète sur l'accueil, allégée ailleurs.

*Critères d'acceptation*
- Les trois états correspondent aux maquettes à 390 et 1440 px, hors en-tête et photo d'accueil (§ 3).
- La barre est absente de `/houmt-souk`, du panier, du paiement et du suivi de commande.
- Aucune erreur d'hydratation dans la console, y compris sur une page préparée à l'avance et ouverte dans un autre état.
- Un lecteur d'écran lit le message une fois, sans les fleurs ; « J-5 » est annoncé « dans 5 jours ».
- Si la page reste ouverte à 17h le jour J, la barre passe seule à « Nouvelle boutique ».

---

### OH3 — Page de la boutique

**OH3-1 · Trouver la boutique**

> En tant que **visiteur venu d'Instagram**, je veux l'adresse, les horaires et l'itinéraire sur une page, afin de venir facilement.

*Maquettes.* `03-page-boutique/`.

*Contenu, dans l'ordre*
1. Nom, date d'ouverture, photo. Boutons « Itinéraire », « WhatsApp », « Ajouter à mon agenda ».
2. Bloc offre, seulement si une offre est confirmée (maquettes `04-blocs-offre/`).
3. « Nous trouver » : adresse, horaires, téléphone cliquable, carte.
4. « Quelques bouquets » : les bouquets mis en avant, déjà utilisés sur l'accueil.
5. « Et toujours à Midoun » : adresse et horaires, déjà dans les réglages.

*Travail.* « Itinéraire » reprend la fiche Google déjà inscrite dans `structured-data.ts`. `MapEmbed` accepte une boutique, au lieu de Midoun seulement. WhatsApp utilise le téléphone de Houmt Souk.

*Critères d'acceptation*
- « Itinéraire » ouvre la bonne position, vérifiée sur place ou par la boutique.
- Aucun appel à Google avant le clic sur « Afficher la carte ».
- Sans photo de la boutique, la page reste équilibrée, avec les fleurs seules.
- Si les bouquets ne se chargent pas ou manquent, leur section est masquée.
- Aucun bouton « Commander », « Acheter » ou « Panier » tant que la commande en ligne est fermée.
- Case décochée : la page répond 404. Si l'API est en panne, elle affiche une erreur avec « Réessayer », pas une 404.

**OH3-2 · Ajouter à l'agenda**

> En tant que **visiteur**, je veux noter l'ouverture dans mon agenda, afin de ne pas l'oublier.

*Travail.* Une adresse `/houmt-souk/ouverture.ics` servie par le site, plutôt qu'un fichier fabriqué dans le navigateur : les téléchargements y sont moins sûrs depuis Instagram.

*Critères d'acceptation*
- L'événement porte le nom, l'adresse, la date et les heures des réglages : 10h à 16h UTC, soit 11h à 17h à Tunis.
- Il s'ajoute sur un iPhone et un Android réels, y compris depuis le navigateur d'Instagram.

**OH3-3 · Après l'ouverture**

> En tant que **visiteur**, je veux une page à jour après le 10 janvier, afin de connaître la boutique et non un événement passé.

*Critères d'acceptation*
- Dès l'état `apres`, la date, le bouton agenda et le bloc offre disparaissent. Le reste demeure, sans limite de temps.

**OH3-4 · Partage et recherche**

*Travail.* Titre, description, fil d'Ariane, plan du site, lien dans le pied de page. Image de partage 1200 × 630 **sans date**, car les réseaux gardent les aperçus en mémoire.

*Critères d'acceptation*
- Le lien envoyé sur WhatsApp et Facebook montre l'image et le titre.
- Les données structurées `Florist` de Houmt Souk n'apparaissent qu'à partir de l'ouverture, sur la page et sur l'accueil. Leur test Google passe.

---

### OH4 — Carrousel

> En tant que **visiteur**, je veux parcourir les offres d'ouverture, afin d'avoir une raison de venir.

*Maquettes.* `02-carrousel/` et `01-accueil-retenu/`.

*Travail.* Un carrousel au-dessus de la photo d'accueil, avec le défilement natif (`scroll-snap`). Première carte : la boutique, avec « Itinéraire ». Puis une carte par offre confirmée. Aucune bibliothèque, pas de défilement automatique. La liste des offres (DO2) est partagée avec la page.

*Critères d'acceptation*
- Une seule carte : ni flèches, ni points, ni bord de carte suivante.
- Utilisable au doigt, à la souris et au clavier ; libellés en français, position annoncée (« 2 sur 4 »).
- Flèche inactive au début et à la fin ; points d'au moins 24 px de zone cliquable.
- Le carrousel disparaît dès l'état `apres`.
- Un test vérifie qu'une offre non confirmée est absente du HTML de production.
- « Bouquet Marina » sans photo : la carte s'affiche sans l'arche vide.

---

### OH5 — Nettoyage et mise en ligne

**OH5-1 · Retirer « Boura 2 »**

*Travail.* Retirer `openingAnnouncement` (API, admin, client, types), le bloc `BouraOpening` et le lien « Découvrir Boura 2 ». Revoir le titre et la description de `/commande-en-ligne`. Adapter les tests existants.

*Critères d'acceptation*
- « Boura 2 » n'apparaît plus dans le code, l'admin ni le site.

**OH5-2 · Ouvrir la vitrine**

*Travail, dans cet ordre*
1. Déployer l'API, puis l'admin.
2. Réglages : saisir adresse, téléphone, horaires et date de Houmt Souk, cocher « Proposer cette boutique sur le site ».
3. Netlify, site client : retirer `COMING_SOON_ENABLED`, garder `NEXT_PUBLIC_ORDERING_ENABLED=false`, recompiler. Côté API, `ORDERING_ENABLED=false`.
4. Dérouler la liste « Interrupteur fermé » de [spec-mode-vitrine.md](spec-mode-vitrine.md) § 10.
5. Publier le lien sur Instagram et Facebook **après** cette étape : avant, il ouvre la page de pré-lancement.

*Critères d'acceptation*
- boura.tn montre le catalogue et la barre ; aucune commande en ligne n'est possible.
- Contrôle sur un vrai téléphone, depuis un lien Instagram.
- Le 10 janvier au matin puis après 17h, un coup d'œil confirme les changements d'état.

## 7. Calendrier

| Date | Étape |
|---|---|
| Mercredi 30 décembre | Décisions du § 4 validées |
| Samedi 2 janvier | OH1, OH2 et OH3 prêts à relire ; dernier jour pour confirmer une offre et fournir les photos |
| Lundi 4 janvier | OH4 et OH5-1 terminés, ou OH4 repoussé ; vérification complète |
| **Mardi 5 janvier** | **Vitrine en ligne**, la barre affiche « J-5 » |
| Mercredi 6 janvier | Dernier délai pour la vitrine (4 jours avant) |
| **Dimanche 10 janvier** | **Ouverture** ; passage à « Nouvelle boutique » à 17h |
| Lundi 1er février | La barre disparaît seule |

## 8. Vérification

- Lint, types, tests et compilation, comme dans la CI, plus le nouveau projet `unit`.
- Tests de navigation : barre selon l'état et la page, case décochée, API en panne, page de la boutique avant et après, fichier `.ics`.
- Comparaison visuelle aux maquettes à 390 et 1440 px dans les trois états ; débordement contrôlé à 360 et 768 px.
- Les captures existantes ne changent pas quand la boutique est décochée.

## 9. Risques

| Risque | Réponse |
|---|---|
| L'ouverture est reportée | Changer la date dans l'admin. Les visuels Instagram et les agendas déjà enregistrés ne suivent pas : publier un message |
| La commande en ligne ouvre avant la boutique | Le retrait à Houmt Souk serait proposé tout de suite. **Règle : ne pas ouvrir la commande avant l'ouverture de la boutique**, ou bloquer d'abord les dates antérieures |
| Cocher la case active aussi les créneaux de Houmt Souk | Sans effet public tant que la commande est fermée. À vérifier avant de l'ouvrir |
| Une offre part sans accord | `confirmed: false` par défaut, et un test |
| Le site vitrine n'est pas prêt le 5 janvier | Barre et page restent invisibles derrière le pré-lancement : c'est le point à surveiller |

## 10. À fournir

| Élément | Avant le | Sans réponse |
|---|---|---|
| Accord sur les décisions du § 4 | 30 décembre | Le développement ne commence pas |
| Offres confirmées et leurs conditions | 2 janvier | Aucune offre affichée |
| Photo de la boutique ou de la Marina | 2 janvier | Fleurs seules |
| Photo du bouquet Marina, si l'offre est retenue | 2 janvier | Carte sans photo |
| Position Google Maps vérifiée | 2 janvier | Celle déjà dans le code |
| Adresse et horaires de Midoun vérifiés dans les Réglages | 4 janvier | Valeurs actuelles |
