# 🗂️ Module Categories (CRUD + Slug) - Guide Complet

**Ticket ClickUp:** #869cdp826  
**Durée estimée:** 1 jour (13 Mars)  
**Priorité:** HIGH 🔴

---

## 📋 Objectif

Créer le module complet de gestion des catégories de bouquets avec :
- CRUD complet (Admin)
- Routes publiques (Client)
- Slug auto-généré (URL friendly)
- Tri par display_order
- Soft delete (is_active)
- Seed 6 catégories de base

---

## 📂 Structure

```
apps/backend/src/categories/
├── entities/
│   └── category.entity.ts       🆕 Entity avec hooks slug
├── dto/
│   ├── create-category.dto.ts   🆕 Validations
│   └── update-category.dto.ts   🆕 Update DTO
├── categories.service.ts        🆕 CRUD + slug logic
├── categories.controller.ts     🆕 Public + Admin routes
└── categories.module.ts         🆕 Module complet
```

---

## 🎯 Endpoints

### Routes Publiques (Frontend Client)

| Méthode | Route | Description | Access |
|---------|-------|-------------|--------|
| GET | `/api/categories` | Liste catégories actives | Public |
| GET | `/api/categories/:slug` | Get par slug | Public |

### Routes Admin (Backoffice)

| Méthode | Route | Description | Access |
|---------|-------|-------------|--------|
| GET | `/api/admin/categories` | Liste toutes | ADMIN |
| GET | `/api/admin/categories/:id` | Get par ID | ADMIN |
| POST | `/api/admin/categories` | Créer | ADMIN |
| PATCH | `/api/admin/categories/:id` | Modifier | ADMIN |
| DELETE | `/api/admin/categories/:id` | Soft delete | ADMIN |

---

## 🔑 Fonctionnalités Clés

### 1. Slug Auto-Généré

L'entity Category a un **hook @BeforeInsert/@BeforeUpdate** :

```typescript
@BeforeInsert()
@BeforeUpdate()
generateSlug() {
  if (!this.slug && this.name) {
    this.slug = this.slugify(this.name);
  }
}
```

**Exemples :**
- "Mariage" → `mariage`
- "Fête des Mères" → `fete-des-meres`
- "Saint-Valentin" → `saint-valentin`

**Avantages :**
- URLs friendly: `/categories/mariage` au lieu de `/categories/uuid`
- SEO optimisé
- Plus lisible

### 2. Display Order

Tri personnalisé via `display_order` :

```typescript
order: { display_order: 'ASC', name: 'ASC' }
```

Permet de contrôler l'ordre d'affichage sur le frontend.

### 3. Routes Séparées Public/Admin

**Deux controllers :**
- `CategoriesPublicController` - Routes `/api/categories` (public)
- `CategoriesAdminController` - Routes `/api/admin/categories` (ADMIN only)

### 4. Soft Delete

Suppression = `is_active: false`, pas de DELETE en DB.

---

## 📝 Installation

### ÉTAPE 1 : Copier les fichiers

```bash
cd D:\Projects\Boura\boura\apps\backend\src

# Créer dossier categories
mkdir categories
cd categories

# Créer sous-dossiers
mkdir entities
mkdir dto

# Copier fichiers (depuis downloads/categories-files)
copy ..\..\..\..\Downloads\categories-files\entities\*.ts entities\
copy ..\..\..\..\Downloads\categories-files\dto\*.ts dto\
copy ..\..\..\..\Downloads\categories-files\*.ts .
```

### ÉTAPE 2 : Ajouter au app.module.ts

**Édite:** `src/app.module.ts`

```typescript
import { CategoriesModule } from './categories/categories.module';

@Module({
  imports: [
    // ... autres modules
    AuthModule,
    UsersModule,
    CategoriesModule, // 🆕 Ajouter ici
  ],
  // ...
})
export class AppModule {}
```

### ÉTAPE 3 : Activer synchronize temporairement

**Édite:** `src/typeorm.config.ts`

```typescript
synchronize: true, // ⚠️ TEMPORAIRE pour créer table
```

### ÉTAPE 4 : Redémarrer backend

```bash
cd D:\Projects\Boura\boura
pnpm dev:backend
```

**Dans les logs, tu dois voir :**
```sql
query: CREATE TABLE "categories" (
  "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
  "name" character varying NOT NULL,
  "slug" character varying NOT NULL,
  ...
)
```

✅ **Table créée !**

### ÉTAPE 5 : Seed les 6 catégories

**Dans un autre terminal :**

```bash
cd D:\Projects\Boura\boura\apps\backend

# Copier le script seed
mkdir -p src\database\seeds
copy Downloads\categories-files\seeds\seed-categories.ts src\database\seeds\

# Lancer le seed
npx ts-node src/database/seeds/seed-categories.ts
```

**Résultat attendu :**
```
🌸 Seed des catégories...
  ✅ "Mariage" créée (slug: mariage)
  ✅ "Anniversaire" créée (slug: anniversaire)
  ✅ "Saint-Valentin" créée (slug: saint-valentin)
  ✅ "Fête des Mères" créée (slug: fete-des-meres)
  ✅ "Deuil" créée (slug: deuil)
  ✅ "Entreprise" créée (slug: entreprise)

✅ Seed des catégories terminé !
📊 6 catégories au total
```

### ÉTAPE 6 : Désactiver synchronize

**Édite:** `src/typeorm.config.ts`

```typescript
synchronize: false, // ✅ Retour à false
```

Redémarre le backend.

---

## 🧪 Tests

### Test 1 : Liste publique

```bash
curl http://localhost:3000/api/categories
```

**Résultat attendu :**
```json
[
  {
    "id": "uuid",
    "name": "Mariage",
    "slug": "mariage",
    "description": "Bouquets élégants pour célébrer votre union",
    "image_url": null,
    "display_order": 1,
    "is_active": true,
    "created_at": "2026-03-13T...",
    "updated_at": "2026-03-13T..."
  },
  {
    "id": "uuid",
    "name": "Anniversaire",
    "slug": "anniversaire",
    ...
  }
  // ... 6 catégories
]
```

### Test 2 : Get par slug (public)

```bash
curl http://localhost:3000/api/categories/mariage
```

**Résultat attendu :**
```json
{
  "id": "uuid",
  "name": "Mariage",
  "slug": "mariage",
  "description": "Bouquets élégants pour célébrer votre union",
  ...
}
```

### Test 3 : Liste admin

```bash
# Ouvrir une session admin : le cookie est gardé dans cookies.txt
curl -c cookies.txt -X POST http://localhost:3000/api/auth/login `
  -H "Content-Type: application/json" `
  -d '{"email": "admin@exemple.tn", "password": "mot-de-passe"}'

curl http://localhost:3000/api/admin/categories `
  -b cookies.txt -H "Origin: http://localhost:3002"
```

### Test 4 : Créer catégorie (admin)

```bash
curl -X POST http://localhost:3000/api/admin/categories `
  -b cookies.txt -H "Origin: http://localhost:3002" `
  -H "Content-Type: application/json" `
  -d '{
    "name": "Naissance",
    "description": "Bouquets pour célébrer une naissance",
    "display_order": 7
  }'
```

**Résultat :**
```json
{
  "id": "nouveau-uuid",
  "name": "Naissance",
  "slug": "naissance", // ✅ Auto-généré !
  "description": "Bouquets pour célébrer une naissance",
  "display_order": 7,
  "is_active": true,
  ...
}
```

### Test 5 : Slug custom

```bash
curl -X POST http://localhost:3000/api/admin/categories `
  -b cookies.txt -H "Origin: http://localhost:3002" `
  -H "Content-Type: application/json" `
  -d '{
    "name": "Fête Spéciale",
    "slug": "fete-speciale-custom",
    "display_order": 8
  }'
```

**Résultat :** Slug utilisé = `fete-speciale-custom` ✅

### Test 6 : Update catégorie

```bash
$CATEGORY_ID = "uuid-de-la-categorie"

curl -X PATCH http://localhost:3000/api/admin/categories/$CATEGORY_ID `
  -b cookies.txt -H "Origin: http://localhost:3002" `
  -H "Content-Type: application/json" `
  -d '{
    "name": "Mariage Premium",
    "description": "Bouquets de luxe pour mariages"
  }'
```

### Test 7 : Slug duplicate (doit échouer)

```bash
curl -X POST http://localhost:3000/api/admin/categories `
  -b cookies.txt -H "Origin: http://localhost:3002" `
  -H "Content-Type: application/json" `
  -d '{
    "name": "Test",
    "slug": "mariage"
  }'
```

**Résultat attendu :**
```json
{
  "statusCode": 409,
  "message": "Une catégorie avec le slug \"mariage\" existe déjà"
}
```

### Test 8 : Delete (soft)

```bash
curl -X DELETE http://localhost:3000/api/admin/categories/$CATEGORY_ID `
  -b cookies.txt -H "Origin: http://localhost:3002"
```

**Résultat :**
```json
{
  "message": "Catégorie \"Naissance\" désactivée avec succès"
}
```

**Vérifier :** GET public ne retourne plus cette catégorie.

### Test 9 : RBAC - FLEURISTE

```bash
# Ouvrir une session fleuriste
curl -c fleuriste.txt -X POST http://localhost:3000/api/auth/login `
  -H "Content-Type: application/json" `
  -d '{"email": "fleuriste@exemple.tn", "password": "mot-de-passe"}'

curl http://localhost:3000/api/admin/categories `
  -b fleuriste.txt -H "Origin: http://localhost:3002"
```

**Résultat attendu :**
```json
{
  "statusCode": 403,
  "message": "Forbidden resource"
}
```

✅ **RBAC fonctionne !**

---

## ✅ Critères d'Acceptance

- [ ] GET `/api/categories` retourne catégories actives triées
- [ ] GET `/api/categories/:slug` retourne catégorie par slug
- [ ] GET `/api/admin/categories` (ADMIN) retourne toutes
- [ ] POST `/api/admin/categories` crée avec slug auto-généré
- [ ] POST avec slug custom → slug utilisé
- [ ] PATCH `/api/admin/categories/:id` modifie
- [ ] DELETE soft delete (is_active=false)
- [ ] Slug unique vérifié (409 si duplicate)
- [ ] Tri par display_order puis name
- [ ] RBAC: Routes admin ADMIN only
- [ ] Seed 6 catégories créées

---

## 📋 Checklist

### Structure
- [ ] Dossier categories/ créé
- [ ] Entity category.entity.ts avec hooks
- [ ] DTOs create + update
- [ ] Service avec CRUD complet
- [ ] Controller avec routes public + admin
- [ ] Module configuré

### Fonctionnalités
- [ ] Slug auto-généré (@BeforeInsert)
- [ ] Slug custom possible
- [ ] Slug unique vérifié
- [ ] Display order tri
- [ ] Soft delete
- [ ] Routes public sans auth
- [ ] Routes admin protégées

### Database
- [ ] Table categories créée
- [ ] Seed 6 catégories exécuté
- [ ] synchronize désactivé

### Tests
- [ ] Liste publique ✅
- [ ] Get par slug ✅
- [ ] Liste admin ✅
- [ ] Create avec slug auto ✅
- [ ] Create avec slug custom ✅
- [ ] Update ✅
- [ ] Delete soft ✅
- [ ] Slug duplicate → 409 ✅
- [ ] RBAC FLEURISTE → 403 ✅

---

## 🎉 Résultat Final

À la fin de ce ticket :

✅ Module Categories opérationnel  
✅ Routes public + admin séparées  
✅ Slug auto-généré fonctionnel  
✅ 6 catégories seedées  
✅ RBAC admin only  
✅ Tests passés  

**Prêt pour le ticket suivant : Products Module !** 🚀

---

## 📊 Catégories Seedées

1. **Mariage** (`mariage`) - display_order: 1
2. **Anniversaire** (`anniversaire`) - display_order: 2
3. **Saint-Valentin** (`saint-valentin`) - display_order: 3
4. **Fête des Mères** (`fete-des-meres`) - display_order: 4
5. **Deuil** (`deuil`) - display_order: 5
6. **Entreprise** (`entreprise`) - display_order: 6

---

**Installation simple + tests complets = Module Categories prêt ! 💪**