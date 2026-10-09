# Spec — Conformité légale et RGPD du site client

| | |
|---|---|
| **Statut** | Développé, en attente de revue |
| **Branche** | `feature/conformite-legale-rgpd` |
| **Périmètre** | `apps/client`, `apps/backend` |
| **Date** | 5 octobre 2026 |

## 1. Besoin

Le site client boura.tn collecte des données personnelles (nom, e-mail, téléphone, adresse de livraison) lors des commandes et peut charger Google Analytics. Avant la mise en production, il doit :

1. informer le visiteur et recueillir son consentement avant tout cookie non essentiel ;
2. publier les documents légaux : CGV, conditions de livraison, politique de confidentialité ;
3. permettre à un client de récupérer ses données (droit d'accès et de portabilité) sans exposer celles des autres.

## 2. Hors périmètre

- Suppression ou rectification des données en libre-service : ces demandes passent par le contact indiqué dans la politique de confidentialité.
- Espace admin : aucun changement.
- Cookies marketing : la catégorie existe dans les préférences mais aucun script n'y est rattaché.
- Validation juridique des textes : à faire relire avant mise en ligne (voir § 8).

## 3. Consentement cookies

### Règles fonctionnelles

| Règle | Détail |
|---|---|
| Première visite | Une bannière s'affiche en bas de page tant qu'aucun choix n'a été fait. |
| Choix proposés | « Tout refuser », « Personnaliser », « Tout accepter », au même niveau. |
| Catégories | Nécessaires (toujours actifs, non désactivables), Analytiques, Marketing. |
| Valeur par défaut | Analytiques et Marketing désactivés. |
| Modification | Le lien « Gérer mes cookies » du footer rouvre les préférences à tout moment. |
| Google Analytics | Chargé uniquement si la catégorie Analytiques est acceptée **et** que `NEXT_PUBLIC_GA_ID` est défini. |

### Implémentation

- État : store Zustand persisté en `localStorage` sous la clé `cookie-consent` (`hasConsented`, `preferences`). L'ouverture de la modale n'est pas persistée.
- `CookieConsentManager` est monté dans le layout racine. Il ne rend rien avant le montage client, pour éviter un écart d'hydratation.
- La modale se ferme avec Échap ou un clic sur le fond ; les interrupteurs utilisent `role="switch"`.

### Limite connue

Retirer le consentement Analytiques après l'avoir donné ne décharge pas le script déjà injecté : il cesse d'être chargé à partir du prochain chargement de page.

## 4. Pages légales

| Route | Contenu |
|---|---|
| `/cgv` | Conditions générales de vente, 14 articles (vendeur, prix, commande, paiement, livraison, rétractation, fraîcheur, litiges…). |
| `/livraison` | 10 sections : zones desservies, délais, créneaux, frais, absence du destinataire, envois cadeaux… |
| `/politique-de-confidentialite` | 10 sections : responsable, données collectées, finalités et bases légales, conservation, cookies, droits, export, contact. |
| `/politique-de-confidentialite/export` | Page de téléchargement atteinte depuis le lien reçu par e-mail. Non indexée. |

Les trois pages de contenu sont des composants serveur, indexables, avec un sommaire ancré. Le footer pointe vers chacune.

## 5. Export des données personnelles

### Parcours

1. Le client saisit son e-mail dans la section 9 de la politique de confidentialité.
2. Le site affiche toujours le même message, que l'adresse soit connue ou non.
3. Si des commandes existent pour cette adresse, un e-mail part avec un lien valable 30 minutes.
4. Le lien ouvre la page d'export ; le bouton télécharge `mes-donnees-boura.json`.

### API

Les deux routes sont publiques (pas de compte client sur le site) et préfixées par `/api`.

| Route | Corps | Réponse |
|---|---|---|
| `POST /gdpr/export/request` | `{ "email": string }` | `200` avec un message générique, dans tous les cas. `400` si l'e-mail est mal formé. |
| `POST /gdpr/export` | `{ "token": string }` | `200` avec l'export. `401` si le jeton est invalide ou expiré. |

Les deux renvoient `429` au-delà de 5 requêtes par 15 minutes et par IP.

### Format de l'export

```json
{
  "exportedAt": "2026-10-05T10:00:00.000Z",
  "email": "client@example.com",
  "totalOrders": 1,
  "orders": [
    {
      "orderNumber": "…",
      "status": "…",
      "paymentStatus": "…",
      "customer": { "name": "…", "email": "…", "phone": "…" },
      "delivery": { "type": "…", "address": "…", "date": "…", "time": "…", "notes": "…", "zone": "…" },
      "amounts": { "total": 0, "discount": 0, "final": 0, "paid": 0 },
      "items": [{ "type": "…", "name": "…", "quantity": 1, "unitPrice": 0, "subtotal": 0 }],
      "notes": "…",
      "source": "…",
      "createdAt": "…"
    }
  ]
}
```

Seules les commandes sont exportées : c'est la seule donnée rattachée à un e-mail client.

### Exigences de sécurité

| Exigence | Réalisation |
|---|---|
| Seul le titulaire de la boîte mail obtient les données | L'export exige un jeton envoyé uniquement à l'adresse demandée. |
| Ne pas révéler qui est client | Réponse identique pour une adresse connue ou inconnue ; l'envoi de l'e-mail n'est pas attendu, pour ne pas créer d'écart de temps de réponse. |
| Jeton limité dans le temps | JWT, expiration 30 minutes. |
| Jeton non réutilisable ailleurs | Signé avec un secret dérivé (`JWT_SECRET` + suffixe `gdpr-export`) et porteur d'un champ `purpose` : il ne vaut pas jeton d'accès, et un jeton d'accès ne vaut pas jeton d'export. |
| Jeton absent des journaux | Transmis dans le fragment de l'URL (`#token=`), lu côté client puis retiré de la barre d'adresse ; envoyé à l'API dans le corps d'un `POST`. |
| Pas de recherche par motif | Égalité stricte sur `LOWER(customerEmail)` ; `%` et `_` ne sont pas des jokers. |
| Limitation des abus | `RateLimitGuard` appliqué au contrôleur, palier dédié `/api/gdpr`. |

### Limites connues

- Le jeton reste réutilisable pendant ses 30 minutes. Un usage unique demanderait de mémoriser les jetons consommés dans Redis.
- Le rate limiting dépend de Redis et compte par IP.

## 6. Configuration

| Variable | Application | Rôle |
|---|---|---|
| `JWT_SECRET` | backend | Base du secret de signature des jetons d'export. Obligatoire. |
| `FRONTEND_CLIENT_URL` | backend | Base du lien envoyé par e-mail. Doit contenir une seule URL. |
| `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `RESEND_FROM_NAME` | backend | Envoi de l'e-mail d'export. |
| `NEXT_PUBLIC_GA_ID` | client | Identifiant Google Analytics. Sans lui, aucun script n'est chargé. |
| `NEXT_PUBLIC_API_URL` | client | Base de l'API. |

## 7. Fichiers

**Backend**
- `src/gdpr/` : module, contrôleur, service, DTO.
- `src/email/templates/data-export.template.ts` et `EmailService.sendDataExportLink`.
- `src/common/rate-limit.guard.ts` : palier `/api/gdpr`.
- `src/app.module.ts` : import de `GdprModule`.

**Client**
- `src/stores/cookie-consent-store.ts`
- `src/components/cookies/` : manager, bannière, modale, bouton du footer.
- `src/app/cgv/`, `src/app/livraison/`, `src/app/politique-de-confidentialite/` (dont `export/`).
- `src/app/layout.tsx`, `src/components/layout/footer.tsx`, `src/app/globals.css` (animation `slide-up`).

## 8. Recette

Aucun test automatisé ne couvre ce lot. À vérifier manuellement :

- [ ] Première visite : la bannière s'affiche ; aucun appel à `googletagmanager.com` avant acceptation.
- [ ] « Tout refuser » : la bannière disparaît et ne revient pas au rechargement ; GA n'est pas chargé.
- [ ] « Tout accepter » avec `NEXT_PUBLIC_GA_ID` défini : GA est chargé une seule fois.
- [ ] « Gérer mes cookies » rouvre la modale avec les choix enregistrés.
- [ ] Les liens du footer mènent aux trois pages légales.
- [ ] Demande d'export avec une adresse inconnue : même message, aucun e-mail.
- [ ] Demande d'export avec une adresse cliente : e-mail reçu, téléchargement du JSON, contenu limité à cette adresse.
- [ ] Jeton modifié ou vieux de plus de 30 minutes : message « lien invalide ou expiré ».
- [ ] Sixième requête `/api/gdpr` en 15 minutes : `429`.
- [ ] Un jeton d'export est refusé sur une route protégée de l'API.

**Avant mise en ligne** : faire relire les CGV et la politique de confidentialité par un juriste (droit tunisien, et RGPD si clientèle européenne), et vérifier les informations du vendeur.
