import 'reflect-metadata';
import { RequestMethod, Type } from '@nestjs/common';
import { AppModule } from '../app.module';
import { ANY_AUTHENTICATED_KEY } from './decorators/any-authenticated.decorator';
import { IS_PUBLIC_KEY } from './decorators/public.decorator';
import { ROLES_KEY } from './decorators/roles.decorator';
import { PUBLIC_ROUTES } from './public-routes.fixture';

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

  it('n’ouvre à une fleuriste que l’atelier', () => {
    expect(all.filter((r) => r.roles?.includes('FLEURISTE')).map((r) => r.name).sort()).toEqual([
      'GET /admin/workshop',
      'GET /admin/workshop/days',
      'PATCH /admin/workshop/orders/:id/status',
    ]);
  });

  it('n’ouvre à un livreur que sa tournée', () => {
    expect(all.filter((r) => r.roles?.includes('COURIER')).map((r) => r.name).sort()).toEqual([
      'GET /courier/tour',
      'POST /courier/deliveries/:id/deliver',
      'POST /courier/deliveries/:id/depart',
      'POST /courier/deliveries/:id/fail',
    ]);
  });

  it('ne laisse aucune route protégée sans règle d’accès', () => {
    expect(
      all.filter((r) => !r.isPublic && !r.anyAccount && !r.roles?.length),
    ).toEqual([]);
    expect(all.filter((r) => r.anyAccount).map((r) => r.name).sort()).toEqual(
      ANY_ACCOUNT_ROUTES,
    );
  });
});
