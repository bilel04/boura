# Mise en ligne (lot 1, T10)

Guide d'exécution de la tâche T10 de [spec-lot1-mise-en-ligne.md](spec-lot1-mise-en-ligne.md).
La commande en ligne reste fermée. Rien ici n'a encore été essayé chez les hébergeurs.

## 1. Comptes et réglages

| Où | À faire |
|---|---|
| Supabase | Base de production et stockage des photos. Activer la sauvegarde automatique et **essayer une restauration**. |
| Upstash | Base Redis (révocation des jetons). |
| Resend | Vérifier le domaine d'envoi (SPF, DKIM). |
| Render | Service créé depuis `render.yaml`. |
| Netlify | Deux sites sur le même dépôt (ci-dessous). |

### Netlify

| Réglage | Site client | Site admin |
|---|---|---|
| Package directory | (racine) | `apps/admin` |
| Commande de build | celle de `netlify.toml` | `pnpm install --frozen-lockfile && pnpm --filter admin build` |
| Dossier publié | celui de `netlify.toml` | `apps/admin/.next` |
| Version de Node | 22, fixée par `netlify.toml` | variable `NODE_VERSION` = `22` |

`netlify.toml` ne décrit que le site client : les réglages de l'admin se saisissent dans Netlify.

## 2. Variables

La liste et le rôle de chaque variable sont dans [`.env.example`](../.env.example).
Générer des secrets propres à la production :

```bash
openssl rand -hex 32
```

| Application | Variables |
|---|---|
| API (Render) | celles de `render.yaml` marquées `sync: false` |
| Client | `API_URL`, `NEXT_PUBLIC_API_URL`, `INTERNAL_API_SECRET`, `SUPABASE_URL`, `NEXT_PUBLIC_ORDERING_ENABLED=false` |
| Admin | `API_URL`, `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_APP_URL`, `NEXTAUTH_URL`, `NEXTAUTH_SECRET`, `INTERNAL_API_SECRET`, `SUPABASE_URL` |

- `INTERNAL_API_SECRET` est le même dans les trois applications.
- `SUPABASE_URL` aussi. Les deux sites la lisent **à la compilation** pour accepter les photos : après un changement de projet Supabase, les recompiler. La compilation échoue sur Netlify si elle manque.
- L'admin n'autorise que l'API (`NEXT_PUBLIC_API_URL`) et les photos (`SUPABASE_URL`), lues à la compilation.
- `TRUST_PROXY_HOPS` dépend de l'hébergeur : la recette le vérifie.
- `FRONTEND_CLIENT_URL` et `FRONTEND_ADMIN_URL` : les adresses publiques, sans barre finale.

## 3. Déploiement, dans cet ordre

1. **Base et API** avec `ORDERING_ENABLED=false`. Les migrations passent avant le démarrage.
2. **Compte admin**, une seule fois, depuis le Shell Render (`ADMIN_EMAIL` doit être une vraie boîte : le mot de passe n'est envoyé que là) :

   ```bash
   pnpm --filter backend seed
   ```

3. **Admin**, puis se connecter et changer le mot de passe. Saisir catégories, produits, bouquets, zones et informations de la boutique.
4. **Client**, après la saisie, pour que le plan du site soit complet.
5. **Domaine**.

## 4. Recette

Contrôles automatiques, sans aucune écriture :

```bash
node scripts/recette.mjs https://api.boura.tn/api https://boura.tn https://admin.boura.tn
```

À la main :

- [ ] Liste « Interrupteur fermé » de [spec-mode-vitrine.md](spec-mode-vitrine.md) § 10.
- [ ] Depuis deux connexions différentes (wifi puis mobile), les limites de débit se comptent séparément. Sinon, corriger `TRUST_PROXY_HOPS`.
- [ ] Admin : parcourir les écrans, console du navigateur ouverte, sans message « Content Security Policy ».
- [ ] Réservation par téléphone avec notes, confirmation, annulation : le stock revient à sa valeur de départ.
- [ ] Message de contact reçu par la boutique, confirmation reçue par le visiteur.
- [ ] Fiche contrôlée avec l'outil de test des résultats enrichis de Google ; plan du site envoyé à la Search Console.
- [ ] Comptes de test absents, textes légaux relus ([spec-conformite-legale-rgpd.md](spec-conformite-legale-rgpd.md) § 8).

## 5. Surveillance et retour arrière

- Surveiller `https://<api>/api/health` avec une alerte par e-mail.
- L'instance Render ne doit pas se mettre en veille : les e-mails partent d'une file traitée par l'API, qui s'arrêterait avec elle.
- Les e-mails abandonnés après plusieurs essais apparaissent dans l'admin, sous Réglages, avec « Relancer ».
- Retour arrière : redéployer la version précédente depuis l'hébergeur.
- Une migration convertit des données (unités des produits, adresses et statuts des bouquets) et en ajoute au schéma : **sauvegarder la base juste avant** toute mise à jour d'une base qui contient déjà des données.
- Sur une base existante, **tous les bouquets « en rupture » passent en « Retiré »** : avant cette version, rien ne les distinguait de ceux retirés à la main. Après la mise à jour, filtrer sur « Retiré » dans l'admin et remettre en vente ceux qui étaient en vraie rupture. Sans stock suffisant, ils reviennent « en rupture » et se réactivent au réassort.
