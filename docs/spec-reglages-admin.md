# Spec — Page de réglages dans l'admin

| | |
|---|---|
| **Statut** | Tranches 1 et 2 développées, sur la branche `feature/reglages-admin` |
| **Origine** | Epic « page de réglages dans l'admin » de [todo.md](../todo.md), ajouté suite à EC6 |
| **Périmètre** | `apps/backend`, `apps/admin`, puis `apps/client` (tranche 2) |
| **Date** | 6 octobre 2026 |

## 1. Besoin

Des valeurs métier qui doivent pouvoir changer sans développeur sont figées dans le code ou dans l'environnement du backend. Les modifier demande un redéploiement. L'admin doit pouvoir les régler lui-même, et voir leur effet.

## 2. Réglages

| Clé | Libellé | Défaut | Bornes | Variable de repli | Public | Tranche |
|---|---|---|---|---|---|---|
| `popularityMinOrders` | Seuil du tri par popularité | 20 | 0 – 10 000 (0 : tri toujours proposé) | `POPULARITY_MIN_ORDERS` | non | 1 |
| `popularityWindowDays` | Fenêtre de comptage des commandes | 90 | 1 – 365 | `POPULARITY_WINDOW_DAYS` | non | 1 |
| `newBadgeDays` | Durée du badge « Nouveau » | 30 | 0 – 365 (0 : badge désactivé) | `NEW_BADGE_DAYS` | oui | 1 (saisie), 2 (lecture par le client) |
| `sameDayCutoffHour` | Heure limite de commande du jour | 14 | 0 – 23 (heure de Tunis) | `SAME_DAY_CUTOFF_HOUR` | non | 2 |

Tous sont des entiers. Une seule définition par réglage : `apps/backend/src/settings/settings.definitions.ts`. Ajouter un réglage = ajouter une entrée et un champ dans le DTO et dans l'admin.

## 3. Règles

- **Ordre de résolution** : valeur enregistrée en base, puis variable d'environnement, puis défaut. Une valeur invalide ou hors bornes à un niveau est ignorée au profit du suivant.
- **Pas de cache** (décision D7) : la valeur est lue à chaque requête, un changement vaut dès la requête suivante.
- **Retirer une valeur** : `null` supprime la ligne en base et rétablit la valeur de repli.
- **Accès** : lecture et écriture admin réservées à `Role.ADMIN`. Seuls les réglages marqués publics sont lisibles sans authentification.
- **Compte de commandes affiché** (décision validée le 6 octobre 2026) : à côté du seuil de popularité, l'admin voit le nombre de commandes actuellement comptées, calculé avec la même requête et la même fenêtre que le tri (`POPULARITY_ORDERS_COUNT_SQL`), pour régler le seuil en connaissance du volume réel.

## 4. API

| Route | Accès | Rôle |
|---|---|---|
| `GET /settings` | public | `{ newBadgeDays }` : réglages publics seulement |
| `GET /admin/settings` | ADMIN | `{ settings: [{ key, group, value, source, fallbackValue, min, max }], popularity: { countedOrders, windowDays, minOrders } }` |
| `PATCH /admin/settings` | ADMIN | Corps : champs à modifier, `null` pour rétablir. Renvoie le même objet que le `GET`. Refus 400 hors bornes ou non entier. |

`source` vaut `database`, `environment` ou `default`. `fallbackValue` est la valeur que prendrait le réglage si l'override était retiré.

## 5. Données

Table `settings` : `key` (clé primaire), `value` (texte, entier écrit en texte, revalidé à la lecture), `updated_at`. Une ligne n'existe que si la valeur a été changée. Migration `1759881600000-CreateSettings`.

## 6. Interface admin

Entrée « Réglages » dans le menu, visible aux seuls ADMIN. Page `/settings` avec un formulaire par groupe ; la tranche 1 n'a que « Catalogue ».

- Chaque champ : libellé, aide, saisie numérique avec unité, origine de la valeur (enregistrée, serveur, défaut) et lien « Rétablir (valeur) » quand une valeur est enregistrée.
- Validation côté client avec les bornes renvoyées par l'API, message sous le champ. Erreur de l'API affichée sous le formulaire.
- Un seul bouton « Enregistrer », qui envoie les champs modifiés. Confirmation par message.
- Sous le seuil de popularité : « N commandes comptées sur les X derniers jours, pour un seuil de Y », avec l'indication que le tri est proposé ou non.

## 7. Tranches

### Tranche 1 — faite

- Backend : module `settings` (entité, migration, service, contrôleurs, DTO). `BouquetsService` lit le seuil et la fenêtre dans `SettingsService` ; les lectures directes de `process.env` de `popularity.ts` sont supprimées.
- Admin : page, menu, requêtes.
- Tests : ordre de repli, bornes, `null`, réglages publics, validation du DTO (`settings.service.spec.ts`) ; specs de `BouquetsService` adaptés.

### Tranche 2 — faite

- **Client** : `useNewBadgeDays()` (`apps/client/src/hooks/use-settings.ts`) lit `newBadgeDays` dans `GET /settings` ; tant que l'API n'a pas répondu ou si elle échoue, aucun badge n'est affiché (pas de badge qui apparaît puis disparaît, ni de badge alors qu'il est désactivé). `isNewBouquet`, `transformBouquetToCard` et `transformBouquetsToCards` prennent la durée en paramètre. Le mock de l'API des tests e2e répond à `GET /settings`.
- **Heure limite du jour** : `BouquetsService` lit `sameDayCutoffHour` et renseigne `Bouquet.sameDayCutoffHour` (champ exclu de la réponse et de la base) sur les bouquets qu'il renvoie (`findAllAdmin`, `findAllPaginated`, `findAllPublic`, `findFeatured`, `findOne`, `findBySlug`) ; l'accesseur synchrone `deliverableToday` l'utilise, avec 14 h à défaut. Les filtres `deliverableToday` et les facettes reçoivent la même heure. La fonction qui lisait `SAME_DAY_CUTOFF_HOUR` dans `same-day.ts` est supprimée : la variable n'est plus lue que par `SettingsService`.
- **Admin** : groupe « Livraison » avec le champ « Heure limite de commande du jour ».
- **Tests** : accès refusé à un fleuriste et route publique sans écriture (`settings.controller.spec.ts`), heure limite enregistrée prioritaire sur la variable et renseignée sur les bouquets, accesseur `deliverableToday` avec heure renseignée.

### Reste à faire

- Un bouquet créé ou modifié renvoie le résultat de `findOne`, donc l'heure limite est bonne ; tout nouveau chemin qui renvoie des entités `Bouquet` doit passer par `applySameDayCutoff`, sinon l'heure par défaut s'applique sans erreur.
- Vérifier à la main dans le navigateur (aucune des deux applications n'a été lancée pendant ce travail).

## 8. Écart assumé

Avant, une fenêtre de popularité à 0 était ramenée à 1 jour. Elle est désormais ignorée comme valeur invalide (retour à la valeur de repli, 90 jours par défaut), conformément à la règle générale de résolution. Le test correspondant a été adapté.
