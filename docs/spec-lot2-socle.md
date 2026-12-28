# Spec — Lot 2 : refaire le socle

| | |
|---|---|
| **Statut** | À valider — décisions ouvertes au § 6 |
| **Objectif** | Préparer le code pour le lot 3 (commande cadeau, créneaux, mandats, remboursements), sans changer ce que voient le client et la boutique |
| **Périmètre** | `apps/backend`, `apps/admin`, types de `apps/client`, `packages/`, CI |
| **Source** | Lecture de `develop` (1f19a33) et essais décrits au § 3 |
| **Date** | 23 décembre 2026 |

## 1. Besoin

Le lot 3 va réécrire la commande. Sur le code actuel, il coûterait cher et serait risqué, pour cinq raisons :

1. **Tout passe par un fichier.** `orders.service.ts` (1 283 lignes) mêle vente, stock, encaissement, e-mails et journal de caisse. Un encaissement s'écrit à quatre endroits, dans deux services.
2. **Un e-mail ou une alerte peut mentir ou se perdre.** Ils partent avant que la commande soit enregistrée, et un échec n'est jamais rejoué.
3. **Les types sont recopiés à la main** dans l'admin et le site : près de 1 000 lignes que rien ne compare à l'API.
4. **Les jetons de l'admin sont lisibles par le navigateur.** Une faille XSS suffirait à les voler. Leur révocation dépend de Redis : s'il est en panne, un jeton révoqué est accepté.
5. **NestJS 10 cohabite avec des modules prévus pour la version 11.**

**Règle du lot.** À comportement égal : les écrans, les prix, les règles de stock et de caisse ne changent pas. Les seules exceptions sont listées au § 5.

## 2. Hors périmètre

| Sujet | Où |
|---|---|
| Commande cadeau, créneaux, mandats, remboursement en espèces, atelier, tournée, accès livreur | Lot 3 |
| Retrait en magasin en erreur 500, dates passées, double envoi, e-mail avec majuscule | Lot 3 : `POST /orders` reste fermé |
| Microservices, deuxième instance de l'API, Kafka | Écartés : une boutique, une instance, une base |
| Cache du catalogue | Écarté par la décision D7 de la [spec du catalogue](spec-catalogue-backend.md) |
| Compte client, double authentification, écran « mes appareils » | Non demandés ; la table des sessions les permettra |

Le lot 2 ne crée aucune table ni colonne « pour plus tard » : chaque ajout sert dans ce lot.

## 3. Ce que les essais ont montré

| Essai | Résultat | Conséquence |
|---|---|---|
| Générer la description OpenAPI de l'API | **Échoue** : `@nestjs/swagger` 11 refuse la route `/media/:bucket/:path(*)` écrite pour NestJS 10 | S1 avant S3 |
| Même essai en contournant cette route | 89 routes, 64 schémas ; **35 routes sans type de réponse exploitable** | Travail principal de S3 |
| Lecture du résultat | `passwordHash` figure dans le schéma `User`, `payments` est dit obligatoire sur `Order` alors qu'il n'est pas chargé | Le contrat doit être vérifié sur de vraies réponses |
| Lecture des entités | Seul `deliveryPrice` est converti à la lecture, et le prix des produits à la réponse. Les autres montants (`totalAmount`, prix des bouquets…) sont lus en texte (`"25.00"`), alors que les types annoncent `number` | S2 avant S3 |
| Charger `pg-boss` 12 depuis un module CommonJS | Fonctionne sur Node 22 ; le paquet exige Node 22.12 ou plus | Voir DS2 |

## 4. Tâches

| # | Tâche | Applications | Taille | Dépend de |
|---|---|---|---|---|
| S1 | NestJS 11 et Node 22 | backend, CI, hébergement | Moyenne | — |
| S2 | Montants en nombres | backend | Petite | S1 |
| S3 | Types générés depuis l'API | toutes | Grande | S2 |
| S4 | File de tâches | backend, admin | Moyenne | S1 |
| S5 | Découpage du module Commandes | backend | Grande | S3, S4 |
| S6 | Sessions en base | backend, admin | Grande | S1, DS1 |
| S7 | Politique de sécurité du contenu (CSP) | admin, client | Petite | S6 |

Une branche et une PR par tâche, vers `develop`. S3 se découpe en trois PR (génération, admin, client), S5 en quatre, S6 en trois. S6 peut avancer en parallèle de S3 à S5.

### S1 — NestJS 11 et Node 22

**Constat.** `@nestjs/core` est en 10.4, mais `swagger`, `websockets`, `platform-socket.io` et `event-emitter` sont en 11 et demandent un cœur 11. La CI tourne sur Node 22, Netlify sur Node 20, et Render n'a pas de version fixée.

**Travail**
1. Passer tous les paquets `@nestjs/*` en 11, avec les types d'Express correspondants.
2. Adapter la route `/media/:bucket/:path(*)` et le `forRoutes('*')` du journal HTTP à la nouvelle syntaxe. Vérifier la lecture des paramètres d'URL (tableaux, booléens), qu'Express 5 analyse autrement.
3. Fixer Node 22 partout : `engines`, `netlify.toml`, réglages de l'admin dans Netlify, `render.yaml`, `docs/mise-en-ligne.md`.
4. Retirer `cache-manager`, `@nestjs/cache-manager` et `@types/cache-manager`, inutilisés, et `test/app.e2e-spec.ts`, qui teste une route disparue.

**Acceptation**
- L'installation ne signale plus de paquet `@nestjs/*` incompatible.
- La liste des routes publiques (test du lot 1) est inchangée.
- Supprimer une photo rangée dans un sous-dossier fonctionne.
- La CI complète passe, filtres du catalogue et des commandes compris.

### S2 — Montants en nombres

**Constat.** PostgreSQL rend les décimaux en texte. Le code compense par des `Number(...)` dispersés ; un seul oubli concatène au lieu d'additionner.

**Travail**
1. Un convertisseur commun, posé sur toutes les colonnes décimales, qui garde `null` à `null`.
2. Retirer les `Number(...)` devenus inutiles dans le backend. Les calculs restent en centimes.
3. Ceux de l'admin et du site partent avec S3.

**Acceptation**
- Un test parcourt les entités : une colonne décimale sans convertisseur le fait échouer.
- Un bouquet sans prix fixe renvoie toujours `null`, pas `0`.
- Les tests de prix, d'encaissement et de journal de caisse passent sans que leurs montants attendus changent.

### S3 — Types générés depuis l'API

**Constat.** Voir § 3. `packages/shared` devait porter les types communs : aucune application ne l'utilise, et les raccourcis déclarés visent un dossier inexistant.

**Principe.** L'API est la seule source. Un script produit sa description, puis les types TypeScript ; les deux fichiers sont versionnés pour que chaque PR montre ce qu'elle change au contrat.

```
contrôleurs et DTO ──► openapi.json ──► schema.d.ts ──► admin et site
                       packages/api-types (remplace packages/shared)
```

**Travail**
1. Activer le module d'analyse de `@nestjs/swagger` à la compilation, et un script `pnpm api:types` qui génère sans base ni serveur (mode `preview` de NestJS, essayé), puis `openapi-typescript`.
2. Donner un type de réponse aux 35 routes qui n'en ont pas : listes paginées, compteurs, réglages, confirmations.
3. Séparer les réponses publiques de celles de l'admin pour les commandes et les bouquets. Elles remplacent `toPublicOrder` et le retrait de champs après coup : **un champ absent du type public n'est pas renvoyé**, au lieu d'être renvoyé si on oublie de l'exclure.
4. Exclure `passwordHash` et `tokenVersion` du contrat.
5. Remplacer les types manuels de l'admin, puis du site. Les schémas de formulaire (Zod) et les fonctions d'appel existantes restent.
6. En CI, régénérer et échouer si le résultat diffère du fichier versionné.
7. Ne pas exposer la documentation Swagger en production.

**Acceptation**
- Renommer un champ d'un DTO sans régénérer fait échouer la CI ; après régénération, la compilation échoue là où l'admin ou le site l'utilise.
- Un test appelle les routes de lecture sur une vraie base et compare chaque réponse à son schéma : ni champ manquant, ni champ en trop.
- Aucune réponse publique ne contient de stock, de note interne ni d'auteur.
- `packages/shared` et les fichiers de types recopiés ont disparu.

### S4 — File de tâches

**Constat**
- `create` lance l'e-mail de confirmation et l'alerte **dans** la transaction. Si l'enregistrement échoue ensuite, le client a reçu la confirmation d'une commande qui n'existe pas. Les alertes de vente sur place, de confirmation et de stock bas ont le même défaut.
- `sendOrderConfirmation` intercepte ses erreurs : un échec est écrit dans le journal, puis oublié.
- Un redéploiement au mauvais moment perd l'envoi sans trace.

**Principe.** L'intention d'envoyer s'écrit dans la même transaction que la commande : les deux existent, ou aucun. Un exécutant, dans le processus de l'API, traite ensuite la file.

**Table `jobs`**

| Colonne | Rôle |
|---|---|
| `id`, `type`, `payload` | Quoi faire. Le contenu ne porte que des identifiants, sauf l'adresse e-mail d'une demande d'export RGPD |
| `status` | `PENDING`, `RUNNING`, `DONE`, `FAILED` |
| `attempts`, `run_at`, `locked_until`, `last_error` | Reprises |
| `dedupe_key` | Unique, facultative : une même intention n'est pas mise deux fois en file |
| `created_at`, `finished_at` | Suivi et purge |

**Travail**
1. Écrire la table, `enqueue(manager, type, payload)`, qui **exige** la transaction en cours, et l'exécutant : `FOR UPDATE SKIP LOCKED`, lecture toutes les 5 secondes, une tâche à la fois.
2. Reprises après 1 min, 5 min, 15 min, 1 h, puis 4 h ; ensuite `FAILED`. Une tâche dont l'exécutant s'est arrêté est reprise quand `locked_until` expire.
3. Une tâche peut donc s'exécuter deux fois. Transmettre son `id` à Resend comme clé d'idempotence, pour qu'un e-mail ne parte qu'une fois.
4. Y passer les quatre envois de l'API : confirmation de commande, message de contact, accusé de réception, lien d'export RGPD. L'e-mail du compte admin créé par `seed` reste direct : la commande doit échouer tout de suite.
   *Précision du 28 décembre 2026 :* cette table est un outbox transactionnel, et l'exécutant reste dans l'API. Garanties, calculs et exception de l'e-mail d'accès : [spec-emails.md](spec-emails.md) § 4.
5. Le lien d'export est créé **au moment de l'envoi** : il expire en 30 minutes, et un jeton ne se stocke pas.
6. Alertes de l'admin : écrire la ligne `notifications` dans la transaction, et ne diffuser en temps réel qu'après son succès. Si la diffusion se perd, l'alerte reste dans la liste.
7. Un échec définitif crée une alerte « E-mail non envoyé ». Réglages affiche les tâches en échec, avec « Relancer ».
8. Supprimer les tâches réussies après 7 jours et les échecs après 30 ; effacer l'adresse d'une demande d'export dès sa réussite.

**Acceptation**
- Une commande dont l'enregistrement échoue en fin de transaction ne laisse ni tâche, ni e-mail, ni alerte.
- Resend coupé puis rétabli : l'e-mail part, une seule fois.
- API arrêtée entre l'enregistrement et l'envoi : l'e-mail part au redémarrage.
- Deux exécutants simultanés ne prennent jamais la même tâche.
- Demander un export pour une adresse inconnue répond comme pour une adresse connue, dans le même temps.

**À vérifier chez l'hébergeur.** L'instance Render ne doit pas se mettre en veille : la file s'arrêterait avec elle.

### S5 — Découpage du module Commandes

**Constat.** Voir § 1. De plus, `calculateDeliveryPrice` lit la base hors de la transaction en cours : chaque création occupe alors deux connexions sur dix. C'est l'origine probable du blocage sous charge relevé dans la revue.

**Cible**

| Service | Responsabilité | Seul à écrire dans |
|---|---|---|
| `orders/order-entry` | Créer : en ligne, réservation, vente sur place, confirmation avec articles | `orders`, `order_items` |
| `orders/order-lifecycle` | Changements de statut, remise, historique | statut et remise de `orders` |
| `orders/order-queries` | Listes, détail, suivi public | rien |
| `stock/stock` | Sortie, retour, ajustement, réassort, rupture | `stock_movements`, quantités de `products` |
| `payments/payments` | Acompte, solde, encaissement à la vente | `order_payments`, montants payés de `orders` |
| `payments/cash-journal` | Journal de caisse du jour | rien |

**Règles**
- Les dépendances vont dans un seul sens : `orders` appelle `stock` et `payments`, jamais l'inverse.
- Un service appelé pendant une transaction reçoit son `manager` et ne fait aucune requête en dehors.
- Les calculs de montants et la table des transitions sont des fonctions pures, testées sans base.
- Ordre des verrous : la commande, puis les produits triés par identifiant.
- Pas de couche supplémentaire (CQRS, bus d'événements, dépôts maison) : des services NestJS simples.

**Travail**, une PR par étape
1. **Stock** : réunir les sorties et retours de `orders.service.ts` et les ajustements de `products.service.ts`.
2. **Encaissements** : une seule fonction pour les quatre écritures ; déplacer le journal de caisse.
3. **Saisie** : mettre en commun la construction des articles, dupliquée entre vente sur place et confirmation ; passer le `manager` au calcul de la livraison.
4. **Cycle de vie et lectures** ; supprimer `orders.service.ts` et `GET /admin/orders/stats`, que l'admin n'appelle pas.

Les tests PostgreSQL existants servent de filet. Avant chaque étape, compléter ce qui n'est pas couvert ; pendant l'étape, ne modifier aucun résultat attendu.

**Acceptation**
- `openapi.json` ne change pas, hors suppression de `stats`.
- Une recherche dans le code ne trouve qu'un service qui écrit dans `order_payments`, et un seul dans `stock_movements`.
- Trente créations simultanées avec livraison aboutissent avec un pool de dix connexions.
- Aucun service issu du découpage ne dépasse 400 lignes.
- Le parcours pilote de l'admin passe sans modification.

### S6 — Sessions en base

**Constat.** L'admin garde deux jetons dans la session next-auth, que tout script de la page peut lire. Environ 400 lignes les rangent, les renouvellent et les révoquent. Redis ne sert plus qu'à cette révocation, et sa panne la désactive sans bruit (`exists` répond `false`).

**Cible**

```
Navigateur (admin.boura.tn) ──► API (api.boura.tn) ──► table sessions
        cookie HttpOnly, posé par l'API et envoyé à elle seule
```

| Élément | Choix |
|---|---|
| Identifiant | 32 octets aléatoires. La base ne garde que son empreinte SHA-256 : une fuite de la base ne donne aucune session |
| Cookie | `__Host-boura_session`, `HttpOnly`, `Secure`, `SameSite=Strict`. En développement, sans préfixe ni `Secure` |
| Table `sessions` | `id`, `token_hash` unique, `user_id` (supprimées avec le compte), `created_at`, `last_seen_at`, `expires_at` |
| Durée | Voir DS3. `last_seen_at` est écrit au plus toutes les 5 minutes |
| Rôle | Lu avec la session, en une requête |

**Travail**, en trois PR pour ne jamais casser l'admin en service
1. **API : ajouter.** Table, connexion qui pose le cookie, garde qui accepte le cookie **ou** l'ancien jeton.
   - Pour toute écriture authentifiée par cookie, refuser une `Origin` absente ou différente de `FRONTEND_ADMIN_URL`. `SameSite` ne suffit pas : `boura.tn` et `admin.boura.tn` sont le même site.
   - Appliquer le même contrôle d'origine à la connexion temps réel, que CORS ne protège pas.
2. **Admin : basculer.** Connexion et déconnexion appellent l'API directement ; `GET /auth/me` donne l'utilisateur ; une réponse 401 renvoie à `/login`.
3. **Retirer.** Jetons d'accès et de renouvellement, `/auth/refresh`, `token_version`, next-auth, Redis, et leurs variables : `REFRESH_TOKEN_SECRET`, `UPSTASH_*`, `NEXTAUTH_*`. Garder `JWT_SECRET`, qui signe les liens d'export RGPD.

**Déconnexions**

| Action | Sessions supprimées |
|---|---|
| Se déconnecter | Celle en cours |
| Changer son mot de passe | Toutes les autres ; celle en cours reçoit un nouvel identifiant |
| Compte désactivé ou rôle modifié | Toutes |

Supprimer une session ferme aussi ses connexions temps réel. Les sessions expirées sont purgées à chaque connexion réussie.

**Conséquences à connaître**
- Le cookie n'atteint pas le serveur de l'admin : la protection des pages se fait dans le navigateur. Les pages ne contiennent aucune donnée, tout vient de l'API, qui reste seule juge. Un visiteur non connecté voit un écran d'attente, puis `/login`. Le contrôle « page protégée » de `scripts/recette.mjs` est à adapter.
- La connexion partant du navigateur, l'API voit la vraie adresse : l'admin n'a plus besoin d'`INTERNAL_API_SECRET`. Le site client le garde.
- Tout le monde devra se reconnecter une fois.

**Acceptation**
- `document.cookie`, `localStorage` et les réponses de l'API ne contiennent aucun identifiant de session.
- Un cookie copié puis rejoué après déconnexion répond 401, sans aucun service extérieur.
- Une écriture envoyée depuis `https://boura.tn` avec le cookie répond 403, envoi de photo compris.
- Désactiver un compte coupe sa requête suivante et sa connexion temps réel.
- Le sixième mot de passe faux est toujours refusé.
- Aucune occurrence de `next-auth` ni d'`upstash` dans le dépôt.

### S7 — Politique de sécurité du contenu

**Travail**
1. **Admin** : politique stricte avec un `nonce` par requête. Autoriser l'API (HTTP et temps réel) et les photos Supabase, rien d'autre.
2. **Site** : pas de session à protéger, et un `nonce` empêcherait de préparer les pages statiques. Se limiter à `object-src 'none'`, `base-uri 'self'`, `form-action 'self'` et `frame-ancestors 'none'`.
3. Observer d'abord en mode « signaler seulement », puis bloquer.

**Acceptation**
- Un script injecté dans une note de commande ne s'exécute pas, et la console le signale comme bloqué.
- Le parcours pilote de l'admin ne produit aucune violation.

## 5. Ce qui change pour les utilisateurs

| Qui | Changement |
|---|---|
| Boutique | Une reconnexion à la mise à jour. Une alerte et une liste quand un e-mail n'est pas parti. |
| Visiteur | Un message de contact est accepté dès qu'il est enregistré (DS4). |
| Client | Rien. |

## 6. Décisions à valider

| # | Question | Proposition | Bloque |
|---|---|---|---|
| DS1 | L'API et l'admin seront-ils sur le même domaine ? | Oui : `api.boura.tn` et `admin.boura.tn`. Avec des adresses `onrender.com` et `netlify.app`, le navigateur n'enverrait pas le cookie, y compris sur les préversions Netlify. | S6 |
| DS2 | File de tâches : table maison ou `pg-boss` ? | **Table maison.** Quatre types d'envois et un faible volume ; elle suit nos migrations et nos transactions TypeORM. `pg-boss` apporterait des tâches planifiées et un suivi plus riche, contre un second schéma géré à part. À reconsidérer si le lot 3 multiplie les tâches planifiées. | S4 |
| DS3 | Durée d'une session ? | 24 h sans activité, comme aujourd'hui, et 30 jours au plus. | S6 |
| DS4 | Que voit le visiteur si l'e-mail de contact échoue ? | « Message reçu », puisqu'il est en base et sera renvoyé ; la boutique est alertée après le dernier échec. Aujourd'hui, il voit une erreur avec le téléphone et WhatsApp : ce repli reste pour une vraie panne de l'API. | S4 |
| DS5 | Passer directement à NestJS 12, sorti en août 2026 ? | Non : viser la 11, que la moitié des modules utilise déjà. La 12 n'a pas été évaluée. | S1 |

## 7. Livraison et risques

**Ordre conseillé :** S1, S2, S3, S4, S5 ; S6 dès que le domaine est en place, puis S7.

**Par rapport à la mise en ligne.** Ce lot ne bloque pas M1. La vitrine peut sortir avant ; `develop` reste publiable après chaque PR.

| Risque | Parade |
|---|---|
| Le découpage change un calcul de caisse ou de stock | Tests PostgreSQL inchangés, contrat comparé, une PR par responsabilité |
| L'admin est bloqué pendant le passage aux sessions | L'API accepte les deux méthodes jusqu'à la troisième PR |
| Un contrat généré mais faux | Réponses réelles comparées au schéma |
| Une migration empêche le retour arrière | Ajouter d'abord, supprimer dans une PR suivante ; sauvegarde avant `token_version` |

## 8. Ce que le lot 3 y trouvera

- **Remboursements et mandats** : un seul service d'encaissement à étendre.
- **Annulations** : statut, stock et caisse dans une même transaction.
- **Livreur extérieur** : un accès qui se coupe immédiatement.
- **Rappels et confirmations** : une file qui n'oublie rien.
- **Nouveaux écrans** : des types qui suivent l'API.

## 9. Terminé quand

- Les sept tâches sont fusionnées et la CI est verte sur `develop`.
- `orders.service.ts`, `packages/shared`, next-auth et Redis ont disparu du dépôt.
- `docs/mise-en-ligne.md`, `.env.example`, `render.yaml` et `scripts/recette.mjs` décrivent la nouvelle configuration.
