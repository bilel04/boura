# 🌸 Boura  - Monorepo

Monorepo e-commerce fleuristerie avec NestJS (backend) et Next.js (client + admin).

## 🏗️ Structure

\`\`\`
boura/
├── apps/
│   ├── backend/      # NestJS API REST
│   ├── client/       # Next.js site client
│   └── admin/        # Next.js backoffice admin
├── packages/
│   └── api-types/    # Contrat de l'API, généré depuis le backend
└── package.json      # Root workspace
\`\`\`

## 🚀 Quick Start

\`\`\`bash
# Installer toutes les dépendances
pnpm install

# Dev toutes les apps en parallèle
pnpm dev

# Dev une seule app
pnpm dev:backend
pnpm dev:client
pnpm dev:admin
\`\`\`

## 📦 Applications

### Backend (apps/backend)
- NestJS 10+
- TypeORM + PostgreSQL
- JWT Auth
- Port: 3000

### Client (apps/client)
- Next.js 14+ App Router
- Tailwind CSS + shadcn/ui
- Port: 3001

### Admin (apps/admin)
- Next.js 14+ App Router
- Dashboard + gestion
- Port: 3002

## 🛠️ Scripts

\`\`\`bash
pnpm dev          # Tout en parallèle
pnpm build        # Build tout
pnpm test         # Tests tout
pnpm lint         # Lint tout
pnpm clean        # Clean node_modules
pnpm api:types    # Régénérer le contrat de l'API après un changement de route ou de DTO
\`\`\`

## 📚 Packages Partagés

### @boura/api-types

L'API est la seule source des types. `pnpm api:types` écrit `openapi.json` puis `schema.d.ts`
à partir des contrôleurs et des DTO, sans base ni serveur ; les deux fichiers sont versionnés,
et la CI échoue s'ils ne sont pas à jour.

```typescript
import type { Schemas } from '@boura/api-types';

type Order = Schemas['AdminOrderDto'];
```

## 🔗 Liens

- Backend API: http://localhost:3000
- Client: http://localhost:3001
- Admin: http://localhost:3002

## 📝 Stack

- **Backend:** NestJS, TypeORM, PostgreSQL, JWT
- **Frontend:** Next.js 14, React Query, Tailwind, shadcn/ui
- **Shared:** TypeScript, pnpm workspaces
- **Tools:** ESLint, Prettier, Husky (optional)

## 🗃️ Database

PostgreSQL 15+ (Supabase)
Base: \`Boura\`

## 🚢 Deployment

- Backend : Railway (réglages du service dans `docs/security/deployment-runbook.md`), santé sur `/api/health`
- Client et admin : Netlify (`netlify.toml`)
- Base et photos : Supabase
- Variables d'environnement : voir `.env.example`
- Guide de mise en ligne et recette : `docs/mise-en-ligne.md`
- CI/CD: GitHub Actions

## 📄 License

Private