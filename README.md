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
│   ├── shared/       # Types & constants partagés
│   └── config/       # Config ESLint/TS partagée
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
\`\`\`

## 📚 Packages Partagés

### @boura/shared
Types TypeScript, DTOs, constantes partagés entre backend et frontend.

\`\`\`typescript
import { Role, OrderStatus, CreateOrderDto } from '@boura/shared';
\`\`\`

## 🔗 Liens

- Backend API: http://localhost:3000
- Client: http://localhost:3001
- Admin: http://localhost:3002
- Docs API: http://localhost:3000/api/docs

## 📝 Stack

- **Backend:** NestJS, TypeORM, PostgreSQL, JWT
- **Frontend:** Next.js 14, React Query, Tailwind, shadcn/ui
- **Shared:** TypeScript, pnpm workspaces
- **Tools:** ESLint, Prettier, Husky (optional)

## 🗃️ Database

PostgreSQL 15+ (Supabase)
Base: \`Boura\`

## 🚢 Deployment

- Backend : Render (`render.yaml`), santé sur `/api/health`
- Client et admin : Netlify (`netlify.toml`)
- Base et photos : Supabase
- Variables d'environnement : voir `.env.example`
- Guide de mise en ligne et recette : `docs/mise-en-ligne.md`
- CI/CD: GitHub Actions

## 📄 License

Private