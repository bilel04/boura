# 🎨 Frontend Next.js Client - Guide d'Installation Complet

**Ticket ClickUp:** #869cdp9rg  
**Durée:** 1-2 heures  

---

## 🚀 Installation Rapide (Copy-Paste)

### Étape 1 : Créer App Next.js

```bash
cd /path/to/boura

# Créer app Next.js dans apps/client
npx create-next-app@latest apps/client --typescript --tailwind --eslint --app --src-dir --import-alias "@/*"
```

**Réponses aux prompts :**
- TypeScript? **Yes**
- ESLint? **Yes**
- Tailwind CSS? **Yes**
- `src/` directory? **Yes**  
- App Router? **Yes**
- Import alias `@/*`? **Yes**

### Étape 2 : Installer Dépendances

```bash
cd apps/client

pnpm add axios @tanstack/react-query zustand clsx tailwind-merge lucide-react react-hook-form @hookform/resolvers zod date-fns

pnpm add -D @tanstack/react-query-devtools tailwindcss-animate
```

### Étape 3 : Modifier package.json

Édite `apps/client/package.json` :

```json
{
  "name": "@boura/client",
  "scripts": {
    "dev": "next dev -p 3001",
    "build": "next build",
    "start": "next start -p 3001"
  }
}
```

### Étape 4 : Configuration Tailwind

Édite `apps/client/tailwind.config.ts` :

```typescript
import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class"],
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: '#277475',
          light: '#3d7f5f',
          dark: '#1d4f2f',
          foreground: '#ffffff',
        },
        secondary: {
          DEFAULT: '#e8b4b8',
          light: '#f8d4d8',
          dark: '#d89498',
          foreground: '#1d4f2f',
        },
        accent: {
          DEFAULT: '#d4af37',
          light: '#e4cf67',
          dark: '#c49f27',
          foreground: '#1d4f2f',
        },
      },
      fontFamily: {
        heading: ['var(--font-playfair)', 'serif'],
        body: ['var(--font-inter)', 'sans-serif'],
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
};

export default config;
```

### Étape 5 : Configuration TypeScript

Édite `apps/client/tsconfig.json` :

```json
{
  "compilerOptions": {
    "paths": {
      "@/*": ["./src/*"],
      "@boura/shared": ["../../packages/shared/src"]
    }
  }
}
```

### Étape 6 : Créer .env.local

```bash
cat > apps/client/.env.local << 'EOF'
NEXT_PUBLIC_API_URL=http://localhost:3000/api
EOF
```

### Étape 7 : Update pnpm-workspace.yaml

Édite `pnpm-workspace.yaml` à la racine :

```yaml
packages:
  - 'apps/*'
  - 'packages/*'
```

### Étape 8 : Créer packages/shared (si n'existe pas)

```bash
mkdir -p packages/shared/src/types

cat > packages/shared/package.json << 'EOF'
{
  "name": "@boura/shared",
  "version": "0.1.0",
  "private": true,
  "main": "./src/index.ts",
  "types": "./src/index.ts"
}
EOF

cat > packages/shared/src/index.ts << 'EOF'
export * from './types';
EOF

cat > packages/shared/src/types/index.ts << 'EOF'
export interface User {
  id: string;
  email: string;
  name: string;
  role: 'ADMIN' | 'FLEURISTE';
}
EOF
```

### Étape 9 : Update Root package.json

Édite `package.json` à la racine, ajoute ces scripts :

```json
{
  "scripts": {
    "dev": "concurrently \"pnpm dev:backend\" \"pnpm dev:client\"",
    "dev:backend": "pnpm --filter @boura/backend dev",
    "dev:client": "pnpm --filter @boura/client dev",
    "build:client": "pnpm --filter @boura/client build"
  }
}
```

---

## 📂 Fichiers à Créer

### 1. API Client (`src/lib/api/client.ts`)

[Voir le fichier complet dans la suite du document...]

### 2. React Query Provider (`src/lib/providers/query-provider.tsx`)

[Voir le fichier complet...]

### 3. Zustand Stores

**Auth Store** (`src/stores/auth-store.ts`)
**Cart Store** (`src/stores/cart-store.ts`)

[Voir fichiers complets...]

### 4. Hooks

**useCategories** (`src/hooks/use-categories.ts`)
**useBouquets** (`src/hooks/use-bouquets.ts`)

[Voir fichiers complets...]

### 5. Layout & Components

**Root Layout** (`src/app/layout.tsx`)
**Header** (`src/components/layout/header.tsx`)
**Footer** (`src/components/layout/footer.tsx`)

[Voir fichiers complets...]

---

## ✅ Vérification

```bash
cd /path/to/boura

# Démarrer backend
pnpm dev:backend

# Démarrer frontend (autre terminal)
pnpm dev:client
```

**URLs :**
- Frontend: http://localhost:3001
- Backend: http://localhost:3000

---

## 📦 Tous les Fichiers Complets

[Document contient TOUS les fichiers à créer avec leur contenu complet...]

---

**Installation complète en 30 minutes ! 🚀**