# Spec — Catalogue : données backend manquantes pour les pages Catégories et Bouquets

| | |
|---|---|
| **Statut** | Décisions D1, D2, D3, D7, D8 validées le 5 octobre 2026 · D4, D5 en attente (appliqués avec la valeur proposée) · D6 validée le 7 octobre 2026 · EC1 à EC8 développés et fusionnés dans `develop` · reste, pour l'EC8, la vérification dans le navigateur |
| **Epics** | EC1 à EC4 (avant ou autour du lancement) · EC5 à EC8 (après le lancement, ils prolongent E5 de la [roadmap](roadmap.md)) |
| **Périmètre** | `apps/backend` pour tous · `apps/admin` pour EC5, EC7, EC8 · `apps/client` pour tous |
| **Source** | [todo.md](../todo.md), sections « Refonte page catégories » et « Refonte page bouquets » |
| **Date** | 5 octobre 2026 |

## 1. Besoin

Les pages `/categories` et `/bouquets` du client suivent les maquettes, sauf les éléments que l'API publique ne sait pas alimenter : compteurs, prix minimum, filtres couleur et « Livrable aujourd'hui », tri par popularité, prix barré, badges.

Cette spec découpe ce travail en huit epics indépendants, ordonnés par rapport valeur/coût.

## 2. Hors périmètre

- Groupes de catégories (onglets « Occasions / Fleurs / Cadeaux ») : inutile avec trois catégories. À rouvrir quand le catalogue s'élargit.
- Badge « Le plus offert » : rien n'est décidé, le badge reste absent.
- Prix « dès » : suppose des variantes de bouquet qui n'existent pas dans le modèle.
- Tout ce qui touche à la commande en ligne ([spec-mode-vitrine.md](spec-mode-vitrine.md)).

## 3. Constats sur l'existant

Trois points relevés dans le code, qui conditionnent les epics. C1 et C2 sont des bugs ; C3 a été vérifié et n'en est pas un.

| # | Constat | Où | Conséquence |
|---|---|---|---|
| C1 | `findAllPaginated` met en cache sous `bouquets:${JSON.stringify(params)}` (5 min), mais les créations, modifications et suppressions de bouquet n'effacent que `bouquets:featured` et `bouquets:public:all`. | `bouquets.service.ts` (≈ l. 150, 456, 471, 516) | Un bouquet modifié ou masqué reste visible dans la liste filtrée jusqu'à 5 minutes. **Réglé par D7 : le cache du catalogue est supprimé (EC1).** |
| C2 | Filtre et tri portent sur la colonne `bouquet.price`, `null` quand le prix est calculé depuis les compositions. | `bouquets.service.ts` (≈ l. 172-190) | Ces bouquets disparaissent dès qu'une tranche de prix est cochée ; le tri par prix les range arbitrairement. **À corriger, quitte à refondre le calcul du prix (D8, EC2).** |
| C3 | Le filtre catégorie s'écrit `bouquet.category IN (:...categories)`, alors que la colonne est `category_id` et que `categories[]` reçoit des identifiants. | `bouquets.service.ts` (≈ l. 168) | **Vérifié, pas un bug.** TypeORM traduit `bouquet.category` en `"bouquet"."category_id"` (SQL généré et relu le 5 octobre 2026) et le client envoie bien des identifiants. Reste à le couvrir par un test de non-régression (EC1). |

Contraintes de l'environnement : `synchronize` est désactivé, toute évolution de schéma passe par une migration dans `apps/backend/src/migrations/` (format `<timestamp>-<Nom>.ts`, comme `AddBouquetSlug`). `RedisService` reste en place pour la révocation des JWT et la limitation de débit ; le cache de données disparaît de tout le backend (D7).

## 4. Vue d'ensemble

```
Avant / autour du lancement
  EC1  Supprimer le cache du catalogue  ──┐
  EC2  Prix effectif, tranches multiples ─┼─►  EC3  Stats par catégorie ──►  EC4  Facettes
                                          ┘

Après le lancement (indépendants, ordre conseillé)
  EC5  Promotions et badges       (admin)
  EC6  Tri par popularité
  EC7  Livrable aujourd'hui       (admin, décision préalable)
  EC8  Couleur                    (admin)
```

### Où l'admin est concerné

| Epic | Admin | Nature |
|---|---|---|
| EC1, EC2, EC3, EC4 | Non | Lecture seule côté public. |
| EC5 | **Oui** | Deux champs dans le formulaire bouquet : prix d'origine, étiquette. |
| EC6 | Non | Calculé depuis les commandes. Option : colonne « Commandes » dans la liste. |
| EC7 | **Oui** | Interrupteur « Livrable le jour même » sur le bouquet. |
| EC8 | **Oui** | Sélecteur de couleurs sur le bouquet. |

Fichiers admin concernés pour EC5, EC7, EC8 : `src/schemas/bouquet.schema.ts`, `src/services/bouquets.ts`, `src/components/shared/Bouquet/CreateBouquetInfoDrawer.tsx` (et le tiroir d'édition qui l'accompagne), `BouquetsView.tsx` si une colonne ou un badge s'ajoute à la liste.

---

## 5. Epics avant / autour du lancement

### EC1 — Supprimer le cache du catalogue

**État (5 octobre 2026) :** terminé côté code. Points 1 à 4 fusionnés (PR #15), étendus à tout le backend (produits, commandes, paiements, tableau de bord). Point 5 : `bouquets.query.spec.ts` vérifie le SQL généré. Point 6 : aucun index n'existait ; migration `AddBouquetListIndexes` ajoutée, **à exécuter sur chaque base** (`npm run migration:run`).

**Décision D7 (validée) :** le catalogue est lu directement en base, sans Redis. Le trafic attendu au lancement est faible, et le cache est la source du défaut C1 (listes périmées jusqu'à 5 minutes après une modification). Sans cache, les epics suivants n'ont plus à gérer d'invalidation.

**But :** ce que le visiteur voit reflète toujours ce que l'admin vient de saisir, avec moins de code à maintenir.

**Récits**
- En tant que gérant, quand je masque un bouquet, il disparaît de `/bouquets` immédiatement.
- En tant que gérant, quand je modifie un prix, la page catégories l'affiche tout de suite.

**Travail**
1. Retirer la lecture et l'écriture de cache de `BouquetsService` : `findAllPaginated`, `findAllPublic`, les bouquets mis en avant, et tous les appels `redisService.del(...)` des mutations.
2. Retirer la même chose de `CategoriesService` : `categories:public`, `categories:all`, `category:{id}`, `category:slug:{slug}`.
3. Ne pas toucher à `RedisService` ni à ses usages qui ne sont pas du cache : la liste de révocation des JWT (`blacklist:{jti}` dans `auth.service.ts` et `jwt.strategy.ts`) et le compteur de `RateLimitGuard` (voir [todo.md](../todo.md)). Retirer l'injection de `RedisService` des services qui n'en ont plus besoin.
4. Mettre à jour les tests : les simulations Redis de `bouquets.service.spec.ts` et `categories.service.spec.ts` n'ont plus à vérifier d'invalidation.
5. Ajouter un test de non-régression sur le filtre catégorie (C3 : un et plusieurs identifiants).
6. Vérifier les index : `bouquets.category_id` et `bouquets.status` servent aux requêtes de liste ; en ajouter par migration s'ils manquent.

**Réintroduction :** si le trafic le demande plus tard, remettre un cache avec invalidation par version (clé `catalog:version` incrémentée à chaque mutation et incluse dans les clés), jamais par suppression de clés par motif. Pas à faire maintenant.

**Critères d'acceptation**
- Créer, modifier, masquer ou supprimer un bouquet est visible au chargement suivant de `/bouquets` et `/categories`.
- Plus aucune clé `bouquets:*` ni `categories:*` n'est écrite dans Redis.
- Redis coupé : le catalogue répond exactement comme Redis allumé.
- Filtre catégorie : test vert.

**Estimation :** 0,5 jour.

---

### EC2 — Prix effectif et tranches de prix multiples

**État (5 octobre 2026) :** développé sur `feature/prix-effectif`. L'expression SQL vit dans `apps/backend/src/bouquets/effective-price.ts`. Vérifié en lecture seule sur la base de développement : le prix SQL et `calculated_price` concordent sur les 14 bouquets, avec le prix saisi comme avec le prix forcé à vide. Écart avec le texte ci-dessous : les tranches cochées ne sont pas portées par l'URL, parce qu'aucun filtre de la page ne l'est aujourd'hui (seuls `?search=` et `?category=` sont lus à l'arrivée).

**But :** filtrer et trier sur le prix que le client voit réellement, et cocher plusieurs tranches à la fois. Corrige le défaut C2, à traiter même si cela impose une refonte (D8).

**Récits**
- En tant que visiteur, je coche « Moins de 60 DT » et « Plus de 100 DT » ensemble.
- En tant que visiteur, un bouquet dont le prix est calculé apparaît dans les tranches et se trie correctement.

**Refonte du calcul du prix**

Aujourd'hui le prix « réel » n'existe qu'en TypeScript (`Bouquet.calculated_price`), après chargement des compositions. La base ne le connaît pas, d'où C2. Deux solutions comparées :

| Option | Verdict |
|---|---|
| Colonne `effective_price` stockée sur le bouquet, recalculée à chaque changement | Rejetée. Le prix d'un produit modifie le prix de tous les bouquets qui le contiennent : recalcul en cascade (produit, composition, bouquet), et un oubli donne un prix faux et silencieux. |
| **Prix effectif calculé en SQL à chaque requête** | **Retenue.** Rien à synchroniser, toujours juste ; sans cache (D7), pas de risque de périmé. Le volume du catalogue rend le coût négligeable. |

**Prix effectif :** `COALESCE(bouquet.price, SUM(composition.quantity × product.price))`, défini **une seule fois** dans un module du backend (fragment SQL réutilisable) et utilisé par le filtre, le tri, EC3, EC4 et l'exposition de `effectivePrice`. La propriété `calculated_price` de l'entité est alignée sur la même règle ; un test compare les deux sur un jeu de bouquets (prix manuel, prix calculé, sans composition).

**Contrat**
- `GET /bouquets?priceRanges[]=0-60&priceRanges[]=100-` — chaque intervalle est `min-max`, une borne peut être absente, bornes incluses, combinés en `OR`.
- `minPrice` / `maxPrice` restent acceptés (compatibilité) et se combinent en `AND` avec `priceRanges`.
- Intervalle mal formé : `400` avec un message clair.
- `sortBy=price_asc|price_desc` utilise le prix effectif.
- La réponse expose `effectivePrice` sur chaque bouquet, pour que le client n'ait plus à le recalculer.

**Critères d'acceptation**
- Un bouquet sans `price` mais composé de produits à 40 DT × 2 apparaît dans « 60 – 100 DT » (prix effectif 80).
- Tri par prix : ordre identique à l'affichage.
- Un bouquet sans composition ni prix (effectif 0) n'apparaît dans aucune tranche haute et ne casse pas le tri.
- Modifier le prix d'un produit change immédiatement le filtrage des bouquets qui le contiennent.

**Client :** remplacer le choix d'une seule tranche par des cases cumulables ; l'URL porte `priceRanges`.

**Estimation :** 1 à 1,5 jour.

---

### EC3 — Nombre de bouquets et prix minimum par catégorie

**État (5 octobre 2026) :** développé sur `feature/categories-compteurs`. Vérifié en lecture seule sur la base de développement : compteur et prix minimum concordent avec un calcul indépendant sur les 6 catégories actives (7 bouquets disponibles, 7 en rupture, 3 catégories sans bouquet disponible). Les deux agrégats sortent d'une seule jointure groupée par catégorie, partagée avec le compteur admin. La page catégories relit la liste à chaque arrivée, même si l'en-tête l'a mise en cache.

**But :** afficher « 24 bouquets · dès 59 DT » sur les cartes de la page catégories.

**Règle (validée, D1) :** ne compter que les bouquets `available`. C'est ce que montre `/bouquets` ; compter les `on_order` annoncerait des bouquets que le visiteur ne trouverait pas dans la liste.

**Contrat**
- `GET /categories` ajoute `bouquetCount: number` et `minPrice: number | null` (prix effectif, EC2).
- `minPrice` est `null` quand `bouquetCount` vaut 0 ou qu'aucun bouquet n'a de prix effectif supérieur à 0.
- L'endpoint admin `findAll` garde son compteur actuel (tous statuts) : il répond à une autre question, « combien de bouquets sont liés », utilisée pour bloquer la désactivation.

**Travail**
- `findAllPublic` : une seule requête avec agrégat groupé par catégorie, pas une requête par catégorie.
- Aucune invalidation à gérer : le cache est supprimé (EC1).
- Client : champs ajoutés à l'interface `Category` (`use-categories.ts`) ; ligne masquée si `bouquetCount` vaut 0 ; données simulées des tests et captures à régénérer.

**Critères d'acceptation**
- Passer un bouquet de `available` à `out_of_stock` met à jour le compteur au chargement suivant.
- Une catégorie sans bouquet disponible affiche la carte sans ligne de compteur.

**Dépend de :** EC1, EC2. **Estimation :** 0,5 à 1 jour.

---

### EC4 — Facettes : compteurs à côté de chaque filtre

**État (6 octobre 2026) :** développé sur `feature/facettes`. Vérifié en lecture seule sur la base de développement : sur 9 combinaisons de filtres (catégories, tranches, bornes, recherche, mélanges), chaque compteur égale le `total` de `GET /bouquets` pour la même combinaison. Écarts avec le texte ci-dessous :
- les tranches sont définies dans `price-bands.ts` et renvoyées avec leur `label` ; le client n'en garde aucune copie, et n'affiche le groupe « Prix » qu'une fois les facettes reçues ;
- une catégorie sans bouquet est absente de `categories` (le client compte alors 0) ;
- `minPrice` / `maxPrice` comptent comme le groupe « prix » : le compteur des tranches les ignore, comme les tranches cochées ;
- un bouquet au prix inconnu ne compte dans aucune tranche, comme il ne passe aucun filtre de prix dans la liste.

**But :** « Mariage (12) », « 60 – 100 DT (8) » dans la colonne de filtres.

**Contrat :** `GET /bouquets/facets` accepte les mêmes paramètres que `GET /bouquets` et renvoie :

```json
{
  "categories": [{ "id": "…", "count": 12 }],
  "priceRanges": [{ "range": "0-60", "count": 5 }, { "range": "60-100", "count": 8 }, { "range": "100-", "count": 3 }],
  "colors": [{ "id": "…", "name": "Rouge", "slug": "rouge", "hex": "#C62828", "count": 4 }],
  "deliverableToday": 6
}
```

- Les clés `colors` et `deliverableToday` n'apparaissent qu'une fois EC8 et EC7 livrés.
- **Règle des facettes :** le compteur d'un groupe ignore le filtre de ce groupe et applique tous les autres. Sans cela, cocher « Mariage » ferait tomber à zéro les compteurs des autres occasions.
- Tranches : définies côté serveur (une constante partagée avec le client via l'API), pas codées en dur dans les deux applications.
- Pas de cache (D7).

**Critères d'acceptation**
- Avec « Mariage » coché, le compteur « Anniversaire » reste celui des bouquets d'anniversaire (filtres hors catégorie appliqués).
- Les compteurs correspondent au `total` renvoyé par `GET /bouquets` pour la même combinaison.

**Dépend de :** EC1, EC2. **Estimation :** 1 à 1,5 jour.

---

## 6. Epics après le lancement

### EC5 — Promotions et badges (admin concerné)

**État (6 octobre 2026) :** développé sur `feature/promotions-badges`, avec le seuil de 30 jours proposé (D4, à confirmer ; une seule constante, `NEW_BADGE_DAYS` dans `apps/client/src/lib/promotion.ts`). Migration `AddBouquetPromotion` **à exécuter sur chaque base**. Écarts avec le texte ci-dessous : l'admin n'a pas de tiroir d'édition, les deux champs sont donc dans le tiroir de création seulement, et la liste affiche le prix barré et l'étiquette sous le prix ; la règle « prix d'origine > prix » est contrôlée sur le résultat final côté API (retirer le prix d'un bouquet qui porte un prix d'origine est refusé). Depuis : le tiroir d'édition existe (`EditBouquetDrawer`, commit `eeea76d`), les deux champs s'y saisissent aussi.

**But :** prix barré avec « −20 DT », badge « Vase offert », badge « Nouveau ».

**Modèle** (migration) :

| Colonne `bouquets` | Type | Règle |
|---|---|---|
| `compare_at_price` | `decimal(10,2)` nullable | Prix d'origine. Doit être strictement supérieur au prix effectif, sinon ignoré à l'affichage et refusé à la saisie. |
| `badge` | `varchar(30)` nullable | Libellé libre (« Vase offert »). Vide = aucun badge. |

- « Nouveau » : aucun champ. Le client le déduit de `createdAt` (seuil proposé : 30 jours, décision D4).
- Le montant du badge de réduction se déduit de l'écart, jamais saisi : un seul chiffre à maintenir.
- `compareAtPrice` n'est accepté que si `price` est renseigné : avec un prix calculé, l'écart n'a pas de base stable.

**Backend :** colonnes, `CreateBouquetDto` / `UpdateBouquetDto` (validation `class-validator`), exposition publique, seed.

**Admin :**
- `bouquet.schema.ts` : `compareAtPrice` (nombre ≥ 0, optionnel), `badge` (texte ≤ 30, optionnel) ; règle croisée « prix d'origine > prix » avec message d'erreur sous le champ.
- Tiroir de création et d'édition : champ « Prix d'origine (barré) » dans la section prix, champ « Étiquette ».
- Liste : pastille de l'étiquette si présente. Optionnel.

**Client :** prix barré et badge de réduction sur la carte et la fiche ; badge libre ; « Nouveau » calculé.

**Critères d'acceptation**
- Saisir un prix d'origine inférieur au prix est refusé dans l'admin et par l'API.
- Retirer le prix d'origine retire le badge de réduction dès l'actualisation.

**Estimation :** 1,5 jour.

---

### EC6 — Tri par popularité

**État (6 octobre 2026) :** développé sur `feature/tri-popularite`, avec le seuil de 20 commandes proposé (D5, à confirmer ; réglable par la variable d'environnement `POPULARITY_MIN_ORDERS`, comme la fenêtre de 90 jours par `POPULARITY_WINDOW_DAYS` ; défauts dans `apps/backend/src/bouquets/popularity.ts`, lus au démarrage du backend). Aucune migration. Vérifié en lecture seule sur la base de développement : le SQL du tri et celui du seuil s'exécutent, et la base ne contient **aucune commande éligible** (0 sur 90 jours) : le repli est donc actif et « Plus récents » reste le tri par défaut. Écarts avec le texte ci-dessous :
- le seuil compte les commandes distinctes ayant au moins une ligne rattachée à un bouquet, sur toute la boutique (pas sur la sélection de filtres en cours) ;
- l'API dit si le repli est actif par `popularEnabled` dans `GET /bouquets/facets` ; le client n'a donc aucune copie du seuil. Sa liste n'attend pas cette réponse : sans choix du visiteur elle demande `popular`, que l'API trie comme `newest` sous le seuil, et ne se charge donc qu'une fois ;
- sans choix du visiteur, « Popularité » est le tri par défaut quand `popularEnabled` est vrai ; l'option n'apparaît pas dans la liste sinon. La dernière valeur reçue reste en vigueur si une requête de facettes échoue ensuite, et un visiteur qui a choisi « Popularité » garde l'option. Si les facettes échouent sans avoir jamais répondu, la liste repasse sur « Plus récents » ;
- la colonne « Commandes (90 j) » de l'admin n'est pas faite (option).

**Correctif (décembre 2026) :** `order_items.bouquet_id` est un texte et `bouquets.id` un `uuid` ; le tri répondait en erreur 500 dès que le seuil était atteint. La comparaison convertit maintenant l'identifiant du bouquet en texte.

**But :** « Popularité » devient le tri par défaut de la maquette.

**Contrat :** `sortBy=popular` dans `GET /bouquets` ; le tri secondaire est `createdAt DESC` pour départager les ex æquo.

**Calcul (recommandé) :** nombre de lignes de commande (`order_items.bouquet_id`) sur les commandes `CONFIRMED`, `PREPARING`, `READY`, `DELIVERED` des 90 derniers jours. Agrégation calculée à la requête, sans cache ni compteur dénormalisé : tant que le volume est faible, la jointure est peu coûteuse et il n'y a rien à synchroniser. Les commandes saisies en magasin ou au téléphone comptent, ce qui donne un signal utile même quand la commande en ligne est fermée.

**Repli :** sous un seuil de commandes (décision D5, 20 proposé), `popular` se comporte comme `newest`. Sans cela, un tri « populaire » reposerait sur quelques commandes et paraîtrait aléatoire.

**Si le volume grossit :** passer à un compteur `order_count` sur `Bouquet`, mis à jour à la confirmation de commande. À ne faire que sur mesure du besoin.

**Admin :** rien d'obligatoire. Option : colonne « Commandes (90 j) » dans la liste.

**Client :** « Popularité » devient le tri par défaut uniquement quand le repli n'est pas actif ; sinon « Plus récents » reste en tête.

**Critères d'acceptation**
- Un bouquet commandé trois fois passe devant un bouquet commandé une fois.
- Une commande `CANCELLED` ou `DRAFT` ne compte pas.
- `order_items.bouquet_id` nul (bouquet supprimé) ne casse pas l'agrégation.

**Estimation :** 1 jour.

---

### EC7 — Filtre et badge « Livrable aujourd'hui » (admin concerné, décision préalable)

**État (6 octobre 2026) :** développé sur `feature/livrable-aujourdhui`. Migration `AddBouquetSameDayDelivery` **à exécuter sur chaque base** (`npm run migration:run`) ; tous les bouquets existants démarrent à « non », l'admin active l'interrupteur bouquet par bouquet. **Heure limite par défaut : 14 h**, valeur choisie faute de proposition dans la décision D3 (à confirmer) ; réglable par `SAME_DAY_CUTOFF_HOUR` (entier de 0 à 23, valeur invalide = défaut, 0 = livraison du jour fermée), lue à chaque requête, fuseau `Africa/Tunis` (`apps/backend/src/bouquets/same-day.ts`). Écarts avec le texte ci-dessous :
- `deliverableToday` est un champ calculé de l'entité (`Bouquet.deliverableToday`), donc présent sur la liste, la fiche et les mis en avant ; le filtre `?deliverableToday=true` applique la même règle en SQL et ne renvoie rien après l'heure limite ;
- le compteur d'EC4 est la clé `deliverableToday` de `GET /bouquets/facets` : il ignore son propre filtre et applique les autres, et vaut 0 après l'heure limite ;
- le client n'a aucune copie de l'heure limite : il affiche ce que l'API annonce, avec la case « Livrable aujourd'hui (n) » dans un groupe « Livraison » (visible une fois les facettes reçues) et une pastille sur les cartes et la fiche ;
- en mode vitrine, la fiche d'un bouquet livrable aujourd'hui ajoute dans l'encart de commande « appelez-nous pour le recevoir dès ce jour » ;
- l'admin n'a pas de tiroir d'édition (voir todo.md) : l'interrupteur n'est saisissable qu'à la création, et la liste affiche une pastille « Jour même » ; il se modifie en attendant par `PATCH /admin/bouquets/:id`. Depuis : le tiroir d'édition existe (`EditBouquetDrawer`, commit `eeea76d`), l'interrupteur s'y saisit aussi ;
- non fait : tester avec la vraie base (aucune exécution de la migration ni de la requête sur Postgres).

**But :** annoncer les bouquets que la boutique peut livrer le jour même.

**Décisions validées (D2, D3) :**

| Élément | Choix proposé |
|---|---|
| Source | Booléen `same_day_delivery` sur le bouquet, réglé dans l'admin. Le calcul à partir des stocks de composition est plus juste mais fragile, et le stock n'est pas fiable à ce stade. |
| Heure limite | Variable d'environnement `SAME_DAY_CUTOFF_HOUR` (fuseau `Africa/Tunis`). Pas de page de réglages dans l'admin aujourd'hui : en créer une pour une valeur n'est pas rentable. |
| Zones | Hors première version. La liste ne connaît pas la zone du visiteur ; le badge annonce la boutique, pas une adresse. |

**Règle :** `deliverableToday = same_day_delivery AND status = 'available' AND heure courante < heure limite`.

**Contrat :** champ `deliverableToday` sur chaque bouquet ; `GET /bouquets?deliverableToday=true` ; compteur dans EC4.

**Cache :** sans cache (D7), la règle est évaluée à chaque requête avec l'heure courante : aucun bouquet ne reste « livrable aujourd'hui » après l'heure limite.

**Admin :** interrupteur « Livrable le jour même » dans le tiroir de création et d'édition, schéma `bouquet.schema.ts`.

**Mode vitrine :** tant que la commande en ligne est fermée, le badge est informatif et doit renvoyer vers le contact par téléphone, pas vers un panier.

**Critères d'acceptation**
- Après l'heure limite, plus aucun bouquet n'est livrable aujourd'hui, sans action manuelle.
- Un bouquet `out_of_stock` n'est jamais livrable aujourd'hui, même avec l'interrupteur actif.

**Estimation :** 1,5 jour.

---

### EC8 — Filtre par couleur (admin concerné)

**État (7 octobre 2026) :** les trois tranches sont développées et fusionnées dans `develop` (backend : PR #25, admin : PR #25, client : PR #26). La migration `CreateColors` est appliquée sur la base de développement, qui est aujourd'hui la seule base (Supabase). La couleur des bouquets existants a été renseignée à la main depuis l'admin. Reste à vérifier à la main la page Couleurs de l'admin et le filtre du client.

**Modèle retenu (changement du 7 octobre, décision D6) :** les couleurs ne sont pas une liste figée dans le code mais des **données gérées depuis l'admin**, avec un nom et un code hexadécimal. Une version précédente de cette spec les voyait en énumération fixe ; elle a été abandonnée avant d'être fusionnée.

**But :** pastilles Rouge, Rose, Blanc, Orange, Pastel, Violet, Multicolore au départ, modifiables et extensibles par le gérant.

**Modèle :** un bouquet peut porter plusieurs couleurs (un bouquet « rose et blanc »).
- Table `colors` : `id`, `name` (unique), `slug` (unique, stable), `hex` (`#RRGGBB`, majuscules), `display_order`, `is_active`.
- Table de liaison `bouquet_colors` (`bouquet_id`, `color_id`), plusieurs à plusieurs. Supprimer un bouquet retire ses liens (`CASCADE`) ; une couleur liée à un bouquet ne peut pas disparaître (`RESTRICT`).
- La migration crée les deux tables et les **sept couleurs de départ**, avec des teintes par défaut que le gérant ajuste. Les bouquets existants restent valides, sans couleur.
- Le `slug` ne change jamais, même quand le nom change : il sert de valeur au filtre, les liens déjà partagés restent valides.
- « Multicolore » a un code neutre : un seul hexa ne peut pas montrer plusieurs couleurs (dégradé éventuel plus tard).

**Contrat**
- `GET /colors` (public) : couleurs actives, `[{ id, name, slug, hex }]`, dans l'ordre d'affichage. Seule source de la liste.
- `GET /bouquets?colors[]=rouge&colors[]=rose` : filtre par `slug`, **OR** entre couleurs. Un slug inconnu ne correspond à aucun bouquet (pas d'erreur : la liste change dans l'admin).
- `POST/PATCH /admin/colors`, `PATCH /admin/colors/:id/activate`, `DELETE /admin/colors/:id` (ADMIN). Pas de suppression définitive : `DELETE` désactive, et la désactivation est refusée (409) tant qu'un bouquet porte la couleur.
- `POST/PATCH /admin/bouquets` acceptent `colorIds: string[]` (identifiants). `PATCH` remplace les couleurs, `[]` les retire toutes, absent les laisse inchangées. Une couleur inconnue (404) ou désactivée (400) est refusée avant toute écriture.
- `GET /bouquets/facets` ajoute `colors: [{ id, name, slug, hex, count }]` (couleurs actives portées par au moins un bouquet) ; compteurs dans EC4.

**Admin :** sélecteur à choix multiple (pastilles cliquables) dans les tiroirs de création et d'édition ; `colors` dans `bouquet.schema.ts`.

**Reprise des données :** les bouquets existants n'ont aucune couleur. Prévoir de les renseigner dans l'admin avant d'activer le filtre côté client, sinon la colonne de filtres filtrera vers presque rien. Le client masque la section tant qu'aucun bouquet n'a de couleur.

**Critères d'acceptation**
- Un bouquet « rose, blanc » ressort sous « Rose » comme sous « Blanc ».
- Couleur inconnue ou désactivée à l'enregistrement d'un bouquet : refusée (404 / 400).
- Changer le nom ou le hexa d'une couleur se voit partout sans toucher aux bouquets ; le slug reste.
- Les compteurs de couleur suivent la règle des facettes d'EC4 : ils ignorent le filtre couleur et appliquent tous les autres.
- Tant qu'aucun bouquet n'a de couleur, le client n'affiche pas la section « Couleur ».

**Estimation :** 2,5 jours (1,5 pour le backend, 1 pour l'admin et le client avec la gestion des couleurs), plus le temps de renseigner le catalogue.

#### Tranche 1 — Backend : modèle, filtre, facettes — faite

Développée sur `feature/couleurs-backend` ; vérifiée sur la base de développement avec le vrai service, dans une transaction annulée (filtre à une et plusieurs couleurs, slug inconnu, facettes avec et sans filtre couleur, remplacement et retrait, refus de désactiver une couleur portée, création et désactivation d'une couleur).

| Élément | Fichier | Travail |
|---|---|---|
| Module | `src/colors/` (nouveau) | Entité `Color`, service, `ColorsPublicController` (`GET /colors`) et `ColorsAdminController` (`/admin/colors`), sur le modèle des catégories. |
| DTO couleur | `colors/dto/` | Nom de 2 à 30 caractères ; `hex` au format `#RRGGBB`, ramené en majuscules ; pas de `slug` à la modification. |
| Migration | `migrations/1759968000000-CreateColors.ts` | Tables `colors` et `bouquet_colors`, index sur `color_id`, sept couleurs de départ. |
| Entité bouquet | `entities/bouquet.entity.ts` | `@ManyToMany` vers `Color` par `bouquet_colors`. Chargée par `findOne`, `findBySlug` et la liste admin ; pas par la liste publique. |
| DTO bouquet | `create-bouquet.dto.ts`, `update-bouquet.dto.ts` | `colorIds` : tableau d'UUID sans doublon. |
| Service bouquet | `bouquets.service.ts` | Couleurs vérifiées avant toute écriture ; `PATCH` n'écrit que la différence dans la table de liaison. |
| Filtre | `bouquets.service.ts`, contrôleur | `colors[]` (slugs), clause `EXISTS` sur la liaison. |
| Facettes | `bouquets.service.ts` | Requête des bouquets retenus (sans filtre couleur) jointe à la liaison et aux couleurs actives. |
| Seed | `seeds/seed-bouquets.ts` | « Élégance » lié à Rouge et Blanc. |

Points d'attention : un bouquet à deux couleurs compte dans chacune (la somme dépasse le total). `GET /bouquets` ne renvoie pas les couleurs de chaque bouquet : le client n'en a pas besoin pour filtrer.

**Terminé quand :** `GET /bouquets?colors[]=rose` renvoie les bouquets roses, `GET /bouquets/facets` donne les compteurs, `build` et les tests passent.

#### Tranche 2 — Admin : gestion des couleurs et saisie sur le bouquet — faite (hors navigateur)

Développée sur `feature/couleurs-backend` ; `tsc` passe, mais l'interface n'a pas encore été lancée dans un navigateur. Écarts avec le plan ci-dessous : page `/colors` avec un seul tiroir pour la création et la modification, erreur 409 affichée dans une boîte de dialogue, pastilles dans la liste des bouquets non faites.

**Gestion des couleurs** (nouvelle page ou tiroir « Couleurs », sur le modèle des catégories) :
- Liste : pastille, nom, code hexa, nombre de bouquets, statut. Ordre d'affichage modifiable.
- Création et modification : nom et sélecteur de couleur avec champ hexa et aperçu de la pastille, validé `#RRGGBB` côté client avec le même message que l'API.
- Désactivation : l'erreur 409 de l'API (« N bouquets la portent ») s'affiche sous le formulaire ; réactivation possible.
- Requêtes et schéma : `src/services/colors.ts`, `src/schemas/color.schema.ts`, hooks sur le modèle de ceux des catégories.

**Sur le bouquet :**
- `src/schemas/bouquet.schema.ts` : `colorIds` (tableau d'UUID, vide par défaut) dans `bouquetFields`, donc dans les schémas de création et de modification.
- `src/types/bouquet.ts` : `colors` (objets renvoyés par l'API) en lecture.
- Pastilles cliquables à choix multiple dans `BouquetInfoFields.tsx` (à confirmer s'il sert bien aux deux tiroirs), alimentées par `GET /colors`, pré-remplies par `EditBouquetDrawer.tsx`. Seules les couleurs actives sont proposées.
- Liste (`BouquetsTable.tsx`) : pastilles de couleur sous le nom, optionnel.
- Vider la sélection envoie `colorIds: []`.

**Terminé quand :** on crée une couleur, on la coche sur un bouquet, on change son hexa et la pastille change partout, on la retire du bouquet puis on la désactive.

**Reprise des données :** faite à la main depuis l'admin (7 octobre 2026) : la couleur de chaque bouquet existant est renseignée.

#### Tranche 3 — Client : filtre « Couleur » — faite

Développée sur `feature/couleurs-client` ; tests smoke et visuels passent (deux tests e2e ajoutés : filtre à une puis deux couleurs avec pastille retirable, groupe absent sans couleur). Une couleur cochée qui disparaît des facettes (autres filtres plus restrictifs) garde son libellé dans la pastille de filtre actif. Non vérifiée sur la vraie API avec des bouquets colorés : le catalogue n'a encore aucune couleur renseignée.

- Types : `GetBouquetsParams.colors` (slugs) et `BouquetFacets.colors` (`{ id, name, slug, hex, count }`) dans `apps/client/src/lib/api/types`.
- `bouquets-service.ts` : `filterParams` ajoute `colors[]`, pour la liste et pour les facettes.
- `use-bouquets.ts` et la page `/bouquets` : groupe « Couleur » dans la colonne de filtres, pastilles avec compteur, cumulables (OR). Nom, hexa et ordre viennent des facettes : le client n'a aucune liste ni aucune teinte à lui.
- Les hexa sont du contenu saisi par le gérant, pas des couleurs de style : la règle « aucune couleur en dur » de la [roadmap](roadmap.md) ne s'applique pas à ces pastilles. Prévoir un liseré pour une pastille blanche sur fond ivoire.
- Le groupe n'apparaît qu'une fois les facettes reçues et si `colors` n'est pas vide, comme les groupes « Prix » et « Livraison ».
- Tests e2e : données simulées enrichies (`apps/client/e2e/support/api.ts`) et captures régénérées dans la même PR.

**Terminé quand :** cocher « Rose » ne laisse que les bouquets roses, les autres compteurs se mettent à jour, et la section est absente tant qu'aucun bouquet n'a de couleur.

**Ordre :** 1, 2 et 3 faites. La tranche 3 a été fusionnée avant la reprise des données, puisqu'elle reste masquée sans couleur ; le catalogue existant a été renseigné à la main depuis l'admin.

---

## 7. Plan de livraison

| Étape | Contenu | Pourquoi dans cet ordre |
|---|---|---|
| 1 | EC1 | Retire le cache : EC2 à EC4 se construisent sans invalidation. |
| 2 | EC2 | Définit le prix effectif réutilisé partout. |
| 3 | EC3 puis EC4 | Les compteurs de la page catégories d'abord, les facettes ensuite. |
| Lancement | | |
| 4 | EC5 | Meilleur rapport valeur/coût côté commerce. |
| 5 | EC6 | Dès qu'il y a des commandes à compter. |
| 6 | EC8 | Demande de renseigner le catalogue. |
| 7 | EC7 | Dernier : le moins urgent, et demande un interrupteur dans l'admin. |

Une branche et une PR par epic, comme pour les pages client (`feature/…`).

## 8. Décisions

| # | Question | Réponse | État | Concerne |
|---|---|---|---|---|
| D1 | Quels bouquets comptent pour les compteurs et le prix minimum d'une catégorie ? | `available` seulement. | **Validée** | EC3 |
| D2 | « Livrable aujourd'hui » : booléen manuel ou calcul depuis le stock ? | Booléen manuel réglé dans l'admin. | **Validée** | EC7 |
| D3 | Heure limite de commande du jour, et zones concernées. | Variable d'environnement `SAME_DAY_CUTOFF_HOUR` (fuseau `Africa/Tunis`) ; zones hors v1. La valeur par défaut, 14 h, n'a pas été fixée par la décision : à confirmer. | **Validée** (valeur par défaut à confirmer) | EC7 |
| D4 | Durée du badge « Nouveau ». | Proposé : 30 jours. | En attente (appliqué en attendant) | EC5 |
| D5 | Nombre minimal de commandes avant d'activer le tri par popularité. | Proposé : 20 (appliqué en attendant). Base de développement : 0 commande éligible le 6 octobre 2026, donc le tri reste sur « Plus récents » tant que le volume réel n'atteint pas le seuil. À rediscuter avec les premiers mois de commandes : si la boutique en reçoit 20 en 90 jours seulement, baisser le seuil ou élargir la fenêtre. | En attente (appliqué en attendant) | EC6 |
| D6 | Liste des couleurs : figée dans le code ou gérée par le gérant ? | Gérée depuis l'admin (nom et code hexadécimal), avec les sept couleurs de la maquette pour point de départ. « Multicolore » : teinte neutre. Désactivation seule, refusée tant qu'un bouquet porte la couleur. Filtre par `slug`. | **Validée** le 7 octobre 2026 (propositions de détail non contredites) | EC8 |
| D7 | Garder le cache Redis ? | Non, suppression dans tout le backend (catalogue, produits, commandes, paiements, tableau de bord) : le trafic de lancement est faible. Redis ne sert plus qu'à la révocation des JWT et à la limitation de débit. À réintroduire avec invalidation par version si le besoin apparaît. | **Validée** | EC1, et tous les autres |
| D8 | Corriger le prix calculé (C2), quitte à refondre ? | Oui. Prix effectif calculé en SQL, défini en un seul endroit ; pas de colonne stockée. | **Validée** | EC2 |

## 9. Tests

Chaque epic ajoute ses tests dans `bouquets.service.spec.ts` ou `categories.service.spec.ts`. Côté client, les données simulées de `apps/client/e2e/support/api` s'enrichissent des nouveaux champs et les captures de référence sont régénérées dans la même PR.
