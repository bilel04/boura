# Spec — Lot 1 : mettre la vitrine en ligne

| | |
|---|---|
| **Statut** | À valider — décisions ouvertes au § 5 |
| **Objectif** | Jalon M1 de la [roadmap](roadmap.md) : première mise en ligne, commande en ligne fermée |
| **Périmètre** | `apps/backend`, `apps/admin`, `apps/client`, CI et hébergement |
| **Source** | Revue de code du 22 décembre 2026 sur `develop` (a8f6c58) |
| **Date** | 23 décembre 2026 |

## 1. Besoin

Le site n'a jamais été en production. Avant de l'ouvrir au public, il faut :

1. que personne ne puisse modifier les données sans y être autorisé ;
2. que la base et la configuration de production soient reconstructibles, et les pannes diagnosticables ;
3. que Google puisse lire et distinguer les fiches ;
4. que la boutique puisse saisir dans l'admin les commandes reçues par téléphone sans fausser son stock ni perdre de notes.

**Règle de tri.** Un défaut entre dans ce lot s'il bloque la mise en ligne ou touche une fonction utilisée dès M1. S'il porte sur du code réécrit au lot 2 ou 3, il devient une exigence de cette réécriture.

## 2. Hors périmètre

| Sujet | Où |
|---|---|
| Sessions en base et cookie `HttpOnly`, retrait de next-auth et de Redis, découpage du module Commandes, file de tâches, types générés | Lot 2 |
| Commande cadeau, créneaux et capacité réglable dans l'admin, mandats Western Union / MoneyGram, accès livreur, remboursement en espèces | Lot 3 |
| Bugs du parcours de commande en ligne : retrait en magasin en erreur 500, blocage à 20 commandes simultanées, dates passées acceptées, double envoi, suivi public trop bavard, e-mail avec majuscule | Lot 3 : `POST /orders` reste fermé (503) d'ici là |
| Cache du catalogue | Écarté par la décision D7 : il n'y en a pas, et cette spec n'en ajoute pas |

**Limite assumée : les encaissements annulés.** Aujourd'hui, une commande annulée disparaît du journal de caisse. C'est juste si l'argent est rendu le jour même, faux sinon. Corriger l'affichage sans enregistrer la sortie d'argent fausserait la caisse dans l'autre sens. Les deux vont donc ensemble, au lot 3, sauf si la décision DL4 les avance.

## 3. Vue d'ensemble

| # | Tâche | Applications | Taille | Dépend de |
|---|---|---|---|---|
| T1 | CI verte et lint réparé | toutes | Petite | — |
| T2 | API fermée par défaut | backend | Petite | T1 |
| T3 | Dépendances et en-têtes de sécurité | toutes | Moyenne | T1 |
| T4 | Jetons révocables | backend, admin | Moyenne | T2 |
| T5 | Limite de débit | backend, admin | Moyenne | T2 |
| T6 | Base reconstructible | backend | Moyenne | T1 |
| T7 | Configuration, journaux, état de santé | backend, admin | Petite | T4, T5 |
| T8 | Vitrine rendue par le serveur | client | Grande | T3, T5 |
| T9 | Bugs du back-office | backend, admin | Moyenne | T6 |
| T10 | Mise en ligne et recette | hébergement | Moyenne | toutes |

Une branche et une PR par tâche, vers `develop`. T8 se découpe en trois PR : fiche, liste, puis catégories et accueil. T3, T4 et T6 peuvent avancer en parallèle.

## 4. Tâches

### T1 — CI verte et lint réparé

**Constat.** `orders.postgres.spec.ts:376` cherche une commande datée du 17 décembre 2026 parmi les commandes récentes du tableau de bord. Celles que les autres tests créent à la date du jour l'en chassent : la suite échoue depuis cette date. Le lint ne démarre ni dans l'admin (`eslint` absent) ni dans le backend (ESLint 8 avec une configuration écrite pour la version 9). La CI ne lance ni le lint, ni le parcours « commande ouverte ».

**Travail**
1. Isoler ce test : vider les commandes avant de l'exécuter, pour que son résultat ne dépende ni de la date du jour ni de l'ordre des tests.
2. Rendre `lint` exécutable dans l'admin et le backend, et retirer `--fix` du script du backend : une vérification ne modifie pas les fichiers.
3. Ajouter à la CI le lint des trois applications, `test:smoke:open` et le build de l'admin.
4. Déclencher la CI aussi à chaque push sur `develop`.

**Acceptation**
- La suite passe avec l'horloge système avancée d'un an.
- Une erreur de lint fait échouer la PR. Les avertissements existants sont tolérés, leur nombre ne peut pas augmenter.

### T2 — API fermée par défaut

**Constat.** Les protections de `delivery-zones.controller.ts` sont commentées : sans connexion, on peut créer, modifier ou désactiver une zone. La cause de fond est que chaque contrôleur doit penser à se protéger.

**Travail**
1. Enregistrer `JwtAuthGuard` puis `RolesGuard` en `APP_GUARD` dans `app.module.ts`. Une route est protégée sauf si elle porte `@Public()`.
2. Refuser aussi une route non publique qui ne déclare aucun rôle, sauf `auth/me`, `auth/logout` et `auth/change-password`, ouvertes à tout compte connecté par un décorateur explicite. Un compte `FLEURISTE` ne doit pas gagner un accès par oubli.
3. Marquer `@Public()` les deux lectures de zones ; mettre `@Roles(Role.ADMIN)` sur les trois écritures.
4. Supprimer `GET /products` et `GET /products/:id` : le site ne les utilise pas, et elles exposent les stocks.
5. Retirer `stockQuantity`, `stockAlertThreshold` et `maxStock` des produits inclus dans les fiches bouquets publiques. L'admin continue de les recevoir.
6. Plafonner `limit` à 500 (`MAX_PAGE_SIZE`) sur `GET /admin/products`.
7. Vérifier que la connexion temps réel (`notifications.gateway.ts`) fonctionne toujours : les gardes globales n'ont pas été écrites pour les WebSockets.

**Acceptation**
- Un test parcourt toutes les routes de l'application et compare celles qui sont publiques à une liste écrite dans le test. Ajouter une route publique oblige à modifier cette liste.
- Sans jeton, `POST`, `PUT` et `DELETE /delivery-zones` répondent 401 ; avec un compte `FLEURISTE`, 403.
- Aucune réponse publique ne contient `stockQuantity`.

### T3 — Dépendances et en-têtes de sécurité

**Constat.** Next.js 16.2.0 (client) et 16.2.3 (admin) cumulent cinq alertes critiques, dont des contournements du proxy qui protège l'admin. `shadcn`, un outil en ligne de commande, est en dépendance de production et apporte une grande partie des 359 alertes.

**Travail**
1. Passer `next` et `eslint-config-next` à la même version dans les deux applications : la 16.5 stable, 16.4.1 au minimum.
2. Mettre à jour `axios`, `next-auth` (4.24.15), `multer` et `socket.io` (serveur et navigateur ensemble).
3. Passer `shadcn` en `devDependencies`. `globals.css` importe `shadcn/tailwind.css` : la compilation doit donc toujours installer les dépendances de développement.
4. Supprimer les `package-lock.json`, sources de confusion à côté de `pnpm-lock.yaml`.
5. Ajouter dans les deux `next.config.ts` : `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin` et `Content-Security-Policy: frame-ancestors 'none'`. Une CSP complète viendra avec les cookies du lot 2.

**Acceptation**
- `pnpm audit --prod` ne remonte aucune alerte critique. Toute alerte haute restante est listée dans la PR avec la raison de l'accepter.
- Captures avant/après identiques sur le client ; parcours pilote de l'admin vert.

### T4 — Jetons révocables

Correctif volontairement minimal : le lot 2 remplace ce mécanisme.

**Constat**
- Le bouton « Se déconnecter » de l'admin n'appelle jamais `POST /auth/logout`. Et cette route ne révoque que le jeton de 15 minutes, pas celui de renouvellement (7 jours).
- Le rôle est lu dans le jeton (`jwt.strategy.ts`), pas en base : un admin rétrogradé garde ses droits jusqu'à expiration.
- Un changement de mot de passe ne coupe aucune session ouverte.
- Sans `REFRESH_TOKEN_SECRET`, les deux jetons sont signés avec la même clé et le jeton de 7 jours ouvre directement l'admin.
- `admin/src/lib/auth.ts:47` : `url.startsWith(baseUrl)` accepte `https://admin.boura.tn.evil.com`.

**Travail**
1. Ajouter un champ `typ` (`access` ou `refresh`) aux jetons. Chaque point d'entrée, WebSocket compris, refuse l'autre type.
2. Ajouter `token_version` (entier, défaut 0) à `users`, et la copier dans les jetons. Toute différence avec la base donne 401.
3. Incrémenter `token_version` au changement de mot de passe, de rôle ou d'e-mail, et à la désactivation du compte.
4. Lire le rôle et l'e-mail en base dans `JwtStrategy`.
5. `POST /auth/logout` reçoit aussi le jeton de renouvellement et révoque les deux. L'admin l'appelle avant `signOut`, et se déconnecte même si l'appel échoue.
6. Comparer les origines avec `new URL(url).origin === baseUrl`.
7. Ramener la durée du jeton de renouvellement à 24 h, celle de la session next-auth.

**Piège.** Après un changement de mot de passe, `ChangePasswordForm` rappelle `/auth/me` avec le jeton courant, que le point 3 vient d'invalider. `PATCH /auth/change-password` doit donc renvoyer une nouvelle paire de jetons, que l'admin enregistre dans la session avant cette vérification.

**Limite.** La révocation à la déconnexion repose encore sur Redis : s'il est en panne, un jeton déconnecté reste accepté jusqu'à son expiration. Le changement de mot de passe, de rôle et la désactivation, eux, n'en dépendent pas.

**Acceptation**
- Un jeton de renouvellement présenté à une route admin donne 401, même si les deux secrets sont identiques.
- Après déconnexion, l'ancien jeton de renouvellement donne 401.
- Un admin rétrogradé est refusé dès sa requête suivante.
- Première connexion avec changement de mot de passe obligatoire : l'utilisateur arrive au tableau de bord sans se reconnecter.

### T5 — Limite de débit

**Constat.** `RateLimitGuard` est commentée dans `app.module.ts` : 60 mots de passe faux d'affilée passent. La réactiver telle quelle créerait d'autres problèmes :

| Problème | Effet |
|---|---|
| `trust proxy` absent | Tous les visiteurs partagent l'adresse du proxy, donc le même compteur. |
| La connexion admin part du serveur Next.js, pas du navigateur | Cinq erreurs d'une personne bloquent toute la boutique. |
| Les pages rendues par le serveur (T8) appellent l'API depuis une seule adresse | Le site entier se heurte à la limite générale. |
| `/auth/refresh` partage la limite de la connexion (5 par 15 min) | Deux onglets ouverts suffisent à déconnecter un admin. |
| Lecture puis écriture séparées dans Redis | Des requêtes simultanées passent au travers ; si Redis tombe, tout passe. |

**Travail**
1. Compter **en mémoire** dans l'API. Il n'y a qu'une instance, c'est atomique et cela ne dépend plus de Redis. Les compteurs repartent à zéro au redéploiement, ce qui est acceptable. À revoir si une deuxième instance est ajoutée.
2. Configurer `trust proxy` avec le nombre exact de proxys de l'hébergeur (`TRUST_PROXY_HOPS`), jamais `true`, qui laisserait un visiteur choisir son adresse.
3. Créer un secret partagé `INTERNAL_API_SECRET`, connu de l'API et des serveurs Next.js seulement. Une requête qui le porte peut transmettre l'adresse réelle du visiteur (`X-Client-IP`) ; sans adresse transmise, elle échappe à la limite générale. Sans secret valide, ces en-têtes sont ignorés.
4. Appliquer les limites ci-dessous. La réponse 429 porte `Retry-After`.

| Route | Limite proposée | Clé |
|---|---|---|
| `POST /auth/login`, échecs seulement | 5 par 15 min | e-mail + adresse |
| `POST /auth/login`, échecs seulement | 20 par 15 min | adresse |
| `POST /auth/refresh` | 60 par 15 min | adresse |
| `POST /email` | 5 par 15 min | adresse |
| `/gdpr` | 5 par 15 min (inchangé) | adresse |
| `POST /orders`, `POST /orders/verify` | 10 par 5 min (inchangé) | adresse |
| Autres | 300 par min | adresse |

La limite générale passe de 100 à 300 parce que plusieurs clients mobiles peuvent partager une même adresse chez leur opérateur.

**Acceptation**
- Le sixième mot de passe faux donne 429 ; un autre admin se connecte normalement au même moment.
- `X-Client-IP` ou `X-Forwarded-For` forgés sans le secret ne changent pas la clé de comptage.
- Redis coupé, les limites s'appliquent toujours.
- La recette de [spec-mode-vitrine.md](spec-mode-vitrine.md) § 10 (onzième envoi refusé) passe au sixième envoi ; mettre cette ligne à jour.

### T6 — Base reconstructible

**Constat.** Sur une base vide, `migration:run` échoue dès la première migration (`relation "bouquets" does not exist`) : le schéma initial n'est dans aucun fichier. Rien ne lance les migrations au déploiement. Seule la table `bouquets` déclare des index de recherche. `orders.delivery_price` est un entier : un tarif de 7,5 DT donne une erreur 500.

**Travail**
1. Écrire une migration initiale, antérieure aux neuf existantes, qui crée le schéma d'avant celles-ci et l'extension `uuid-ossp`. Si la table `orders` existe déjà, elle ne fait rien : la base de développement n'est pas touchée.
2. Passer `orders.delivery_price` en `decimal(10,2)`, et vérifier que chaque calcul convertit la valeur avec `Number()` : PostgreSQL renvoie les décimaux sous forme de texte.
3. Ajouter les index suivants :

   | Table | Colonnes | Sert à |
   |---|---|---|
   | `orders` | `created_at` ; `(status, created_at)` ; `delivery_date` | Liste, tableau de bord |
   | `order_items` | `order_id` ; `bouquet_id` | Détail, popularité |
   | `order_payments` | `order_id` ; `paid_at` | Solde, journal de caisse |
   | `stock_movements` | `(product_id, created_at)` ; `(reference_type, reference_id)` | Historique, annulation (T9) |
   | `bouquet_compositions` | `product_id` | Rupture et retour en vente |

4. Lancer les migrations compilées avant chaque démarrage de version. Si elles échouent, l'ancienne version reste en service.
5. Ajouter à la CI : base vide, toutes les migrations, puis comparaison avec les entités.

**Acceptation**
- Une base vide devient utilisable avec `migration:run` puis `seed`.
- La comparaison entre schéma et entités ne trouve aucun écart. La CI échoue si une entité change sans migration.
- Sur une copie de la base de développement, aucune donnée n'est modifiée par la migration initiale.
- Une réservation avec une zone à 7,5 DT s'enregistre et s'affiche au bon prix.

### T7 — Configuration, journaux, état de santé

**Constat.** `render.yaml` et `.env.example` oublient des variables indispensables et en citent qui ne sont pas lues (`SUPABASE_KEY`, `SMTP_*`). Une erreur 500 est journalisée sans sa cause hors développement. Le journal HTTP écrit `POST /` à la place du chemin.

**Travail**
1. Valider la configuration au démarrage. En production, l'API refuse de démarrer et nomme **toutes** les variables fautives, sans afficher leur valeur.

   | Application | Obligatoires en production |
   |---|---|
   | Backend | `DATABASE_URL`, `JWT_SECRET`, `REFRESH_TOKEN_SECRET` (différent du précédent, 32 caractères au moins chacun), `FRONTEND_CLIENT_URL`, `FRONTEND_ADMIN_URL`, `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `ADMIN_EMAIL`, `INTERNAL_API_SECRET`, `TRUST_PROXY_HOPS` |
   | Admin | `API_URL`, `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_APP_URL`, `NEXTAUTH_URL`, `NEXTAUTH_SECRET`, `INTERNAL_API_SECRET` |
   | Client | `API_URL`, `NEXT_PUBLIC_API_URL`, `INTERNAL_API_SECRET` |

2. Aligner `.env.example`, le fichier de l'hébergeur et le README sur cette liste. Le README annonce Railway et Vercel, le dépôt contient des fichiers Render et Netlify (DL1).
3. Journaliser la pile complète de toute erreur 500, avec le `requestId` renvoyé au visiteur. Ne jamais journaliser le corps des requêtes, les mots de passe ni les jetons.
4. Utiliser `originalUrl`, sans ses paramètres : ils contiennent des e-mails et des jetons de suivi.
5. Remplacer `GET /api` (« Hello World! ») par `GET /api/health`, public : 200 si la base répond, 503 sinon.

**Acceptation**
- Démarrer sans `RESEND_API_KEY` ni `ADMIN_EMAIL` en production échoue avec un seul message qui cite les deux.
- Une erreur provoquée en production se retrouve dans les journaux à partir de son `requestId`, avec sa cause.
- Aucune adresse e-mail n'apparaît dans les lignes du journal HTTP.

### T8 — Vitrine rendue par le serveur

**Constat.** Fiches, liste et catégories se construisent dans le navigateur. Google reçoit un HTML sans nom de bouquet, le même titre partout, et l'accueil comme adresse canonique de toutes les pages (`layout.tsx:148`). Un bouquet inexistant répond 200. Les données structurées de l'accueil donnent les coordonnées de Tunis, un `logo.png` qui n'existe pas, et la boutique fermée le dimanche alors que ses informations par défaut l'annoncent ouverte.

**Travail**
1. **Accès aux données.** Un module réservé au serveur appelle l'API avec `API_URL` et `INTERNAL_API_SECRET`, sans cache (D7) et avec un délai maximal de 5 secondes. Le secret ne doit apparaître dans aucun fichier envoyé au navigateur.
2. **Fiche `/bouquets/[slug]`.** Page serveur, avec un petit composant navigateur pour la galerie et l'achat. `generateMetadata` fournit titre, description, adresse canonique et image de partage. Données structurées `Product` avec prix en TND et disponibilité. `notFound()` si l'API répond 404. Une panne de l'API affiche une erreur, jamais une 404 : Google retirerait la fiche.
3. **Liste `/bouquets`.** Le premier affichage vient du serveur, filtres `?search=` et `?category=` compris, puis React Query prend le relais. Le comportement des filtres ne change pas.
4. **`/categories` et bouquets mis en avant de l'accueil.** Même principe.
5. **Métadonnées.** Retirer l'adresse canonique du layout et en donner une à chaque page. Donner un titre à `/bouquets`, `/categories` et `/contact`. Remplacer « livraison Tunisie » par Djerba (D6).
6. **Données structurées de l'accueil.** Adresse et téléphone issus de `shop-info`, coordonnées et horaires validés par la boutique (DL5), logo existant.
7. **Tests.** Les tests simulent l'API en interceptant les requêtes du navigateur : ils ne verront pas celles du serveur. Remplacer cette interception par un petit serveur de test qui sert les mêmes données aux deux.

**Acceptation**
- JavaScript désactivé, une fiche affiche nom, prix, description et photo ; la liste affiche ses bouquets.
- Deux fiches ont des titres et des adresses canoniques différents.
- Un bouquet inconnu ou retiré répond 404 ; API coupée, la page répond en erreur 5xx.
- Un prix modifié dans l'admin est visible au rechargement suivant.
- Le build réussit sans API joignable.
- Tests de fumée verts dans les deux modes, captures identiques.

### T9 — Bugs du back-office

**1. Bouquet retiré qui revient en vente.** L'action « Mettre en rupture » et la rupture automatique partagent le statut `out_of_stock`. Dès qu'une fleur est réapprovisionnée, `restoreBouquetsIfEligible` remet le bouquet en vente.
- Ajouter le statut `retired` (« Retiré »), que seul un admin pose et lève. `out_of_stock` devient réservé au calcul automatique.
- Le bouton devient « Retirer de la vente » / « Remettre en vente ». Le formulaire propose Disponible, Sur commande et Retiré.
- Ni la déduction de stock ni le réapprovisionnement ne touchent un bouquet retiré.
- Un bouquet retiré répond 404 sur le site.

**2. Stock non rendu à l'annulation.**
- Enregistrer la commande dans `reference_type` et `reference_id` des mouvements de sortie : ces colonnes existent déjà.
- À l'annulation, rendre les quantités **réellement sorties** d'après ces mouvements, pas d'après la composition actuelle, qui a pu changer. Créer des mouvements d'entrée, dans la même transaction, puis relancer la remise en vente automatique.
- Règle selon le statut : voir DL2.

**3. Brouillons.** Enregistrer `notes`, que `createDraft` ignore. Refuser de confirmer une commande sans article par `PATCH /admin/orders/:id/status`.

**4. Produits.** `PATCH /admin/products/:id` : retirer la valeur par défaut `piece`, accepter les unités de la création (`TIGE`, `BOUQUET`, `PIECE`, `PAPIER`), et refuser `stockQuantity`. Le stock ne change que par la route dédiée, qui écrit un mouvement. Convertir les anciennes unités par migration.

**5. Adresses des bouquets.** Deux bouquets du même nom donnent une erreur 500 : ajouter un suffixe (`-2`). Et la fonction commune `slugify` supprime les lettres accentuées : « Élégance d'été » devient `lgance-dt`. Les convertir en lettres simples, et recalculer les adresses existantes, tant qu'aucune n'est connue de Google. Le service des catégories a déjà la bonne version : en faire la fonction commune, que les couleurs utilisent aussi.

**6. Formulaire de contact.** Resend signale ses échecs dans sa réponse, sans lever d'erreur : le code ne les voit pas et le visiteur lit « envoyé avec succès ». Lire cette réponse pour tous les e-mails. Si le message n'a pas pu partir, le garder en base, journaliser l'échec et proposer au visiteur le téléphone et WhatsApp.

**Acceptation**
- Retirer un bouquet, réapprovisionner chacune de ses fleurs : il reste retiré.
- Stock à 100, commande confirmée (94), composition du bouquet modifiée, commande annulée : le stock revient à 100. Deux annulations simultanées ne le rendent qu'une fois.
- Les notes saisies à la création d'une réservation apparaissent dans son détail.
- Modifier le nom d'un produit ne change ni son unité ni son stock.
- Avec une clé Resend invalide, le formulaire affiche une erreur et le message est en base.

### T10 — Mise en ligne et recette

**Préparation**
- [ ] Hébergeurs, base et domaine de production créés (DL1), variables du § T7 renseignées, secrets générés pour la production et différents de ceux du développement.
- [ ] Domaine d'envoi vérifié chez Resend (SPF, DKIM).
- [ ] Sauvegarde automatique de la base active, et une restauration essayée.
- [ ] Surveillance de `/api/health` avec alerte par e-mail.
- [ ] Compte admin créé par `seed`, mot de passe changé, comptes de test absents.
- [ ] Catalogue, zones et informations de la boutique saisis et relus.
- [ ] Textes légaux relus ([spec-conformite-legale-rgpd.md](spec-conformite-legale-rgpd.md) § 8).

**Déploiement**, dans cet ordre : base et migrations, API avec `ORDERING_ENABLED=false`, admin, client avec `NEXT_PUBLIC_ORDERING_ENABLED=false`, puis le domaine.

**Recette en production**
- [ ] Mode vitrine : liste « Interrupteur fermé » de [spec-mode-vitrine.md](spec-mode-vitrine.md) § 10.
- [ ] Depuis deux connexions différentes, les limites de débit se comptent séparément : `TRUST_PROXY_HOPS` est juste.
- [ ] Écriture d'une zone sans jeton : 401.
- [ ] Réservation par téléphone avec notes, confirmation, annulation : stock revenu à sa valeur de départ.
- [ ] Message de contact reçu par la boutique, confirmation reçue par le visiteur.
- [ ] Fiche contrôlée avec l'outil de test des résultats enrichis de Google ; plan du site envoyé à la Search Console.

**Retour arrière.** Redéployer la version précédente depuis l'hébergeur. Les migrations de ce lot ajoutent ou élargissent, sauf deux qui convertissent des données (unités de produits, adresses) : sauvegarder la base juste avant.

## 5. Décisions à valider

| # | Question | Proposition | Bloque |
|---|---|---|---|
| DL1 | Quels hébergeurs ? Le README et les fichiers du dépôt se contredisent. | Garder ce que le dépôt configure : Render (API), Netlify (client et admin), Supabase (base et photos). | T5, T6, T10 |
| DL2 | Quand une commande déjà en préparation ou prête est annulée, les fleurs reviennent-elles en stock ? | Confirmée : retour automatique. En préparation ou prête : l'admin choisit « Remettre en stock » ou « Perte », sans choix par défaut. | T9 |
| DL3 | Les limites de débit du § T5 conviennent-elles ? | Oui, à ajuster après un mois de journaux. | — |
| DL4 | La boutique prendra-t-elle des acomptes dès la mise en ligne, avec un risque de les rembourser un autre jour ? | Si oui, avancer dans ce lot un remboursement simple en espèces : montant, motif, auteur, sortie de caisse à la date du jour, encaissement d'origine conservé. Sinon, lot 3. | T9 |
| DL5 | Coordonnées GPS et horaires exacts de la boutique ? | À fournir par la boutique. Sans réponse, retirer ces champs plutôt que publier des valeurs fausses. | T8 |

## 6. Terminé quand

- Les dix tâches sont fusionnées et la CI est verte sur `develop`.
- La recette du § T10 est cochée en production.
- La commande en ligne est fermée, sur le site comme dans l'API.
