import 'reflect-metadata';
import { RequestMethod, Type } from '@nestjs/common';
import { AppModule } from '../app.module';
import { stripPrivateFields } from '../common/interceptors/public-response.interceptor';
import { ANY_AUTHENTICATED_KEY } from './decorators/any-authenticated.decorator';
import { IS_PUBLIC_KEY } from './decorators/public.decorator';
import { ROLES_KEY } from './decorators/roles.decorator';

// Toute route publique doit figurer ici : en ajouter une est une décision.
const PUBLIC_ROUTES = [
  'GET /bouquets',
  'GET /bouquets/:id',
  'GET /bouquets/:id/availability',
  'GET /bouquets/:id/price',
  'GET /bouquets/facets',
  'GET /bouquets/featured',
  'GET /bouquets/slug/:slug',
  'GET /categories',
  'GET /categories/:slug',
  'GET /colors',
  'GET /delivery-zones',
  'GET /delivery-zones/:id',
  'GET /health',
  'GET /orders/number/:orderNumber',
  'GET /orders/verify',
  'GET /settings',
  'GET /shop-info',
  'POST /auth/login',
  'POST /auth/refresh',
  'POST /email',
  'POST /gdpr/export',
  'POST /gdpr/export/request',
  'POST /orders',
];

const ANY_ACCOUNT_ROUTES = [
  'GET /auth/me',
  'PATCH /auth/change-password',
  'POST /auth/logout',
];

interface Route {
  name: string;
  isPublic: boolean;
  anyAccount: boolean;
  roles?: string[];
}

function controllers(entry: unknown, seen = new Set<unknown>()): Type[] {
  if (!entry || seen.has(entry)) return [];
  seen.add(entry);
  const dynamic = entry as {
    module?: Type;
    imports?: unknown[];
    controllers?: Type[];
  };
  const target = typeof entry === 'function' ? entry : dynamic.module;
  if (!target) return [];
  const read = (key: string) =>
    (Reflect.getMetadata(key, target) as unknown[] | undefined) ?? [];
  return [
    ...(read('controllers') as Type[]),
    ...(dynamic.controllers ?? []),
    ...[...read('imports'), ...(dynamic.imports ?? [])].flatMap((child) =>
      controllers(child, seen),
    ),
  ];
}

function routes(): Route[] {
  return [...new Set(controllers(AppModule))].flatMap((controller) => {
    const prefix = Reflect.getMetadata('path', controller) as string;
    const prototype = controller.prototype as Record<string, unknown>;
    return Object.getOwnPropertyNames(prototype).flatMap((property) => {
      const handler = prototype[property] as object;
      if (property === 'constructor' || typeof handler !== 'function') return [];
      const method = Reflect.getMetadata('method', handler) as number;
      if (method === undefined) return [];
      const path = [prefix, Reflect.getMetadata('path', handler) as string]
        .join('/')
        .split('/')
        .filter(Boolean)
        .join('/');
      const meta = <T>(key: string) =>
        (Reflect.getMetadata(key, handler) ??
          Reflect.getMetadata(key, controller)) as T;
      return {
        name: `${RequestMethod[method]} /${path}`,
        isPublic: !!meta<boolean>(IS_PUBLIC_KEY),
        anyAccount: !!meta<boolean>(ANY_AUTHENTICATED_KEY),
        roles: meta<string[] | undefined>(ROLES_KEY),
      };
    });
  });
}

describe('Exposition de l’API', () => {
  const all = routes();

  it('n’ouvre au public que les routes listées', () => {
    expect(all.filter((r) => r.isPublic).map((r) => r.name).sort()).toEqual(
      [...PUBLIC_ROUTES].sort(),
    );
  });

  it('ne laisse aucune route protégée sans règle d’accès', () => {
    expect(
      all.filter((r) => !r.isPublic && !r.anyAccount && !r.roles?.length),
    ).toEqual([]);
    expect(all.filter((r) => r.anyAccount).map((r) => r.name).sort()).toEqual(
      ANY_ACCOUNT_ROUTES,
    );
  });

  it('retire les champs de stock à toute profondeur, sans toucher au reste', () => {
    const createdAt = new Date('2026-01-01T00:00:00Z');
    const stripped = stripPrivateFields([
      {
        createdAt,
        compositions: [
          {
            quantity: 3,
            product: {
              name: 'Rose',
              stockQuantity: 12,
              stockAlertThreshold: 2,
              maxStock: 100,
            },
          },
        ],
      },
    ]);
    expect(stripped).toEqual([
      {
        createdAt,
        compositions: [{ quantity: 3, product: { name: 'Rose' } }],
      },
    ]);
  });
});
