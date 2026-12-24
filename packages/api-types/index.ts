/**
 * Contrat de l'API, à importer avec `import type`. `schema.d.ts` est généré par
 * `pnpm api:types` depuis les contrôleurs et les DTO du backend : c'est là, et
 * nulle part ailleurs, qu'un champ se change.
 */
import type { components } from './schema';

export type { components, paths } from './schema';
export type Schemas = components['schemas'];
