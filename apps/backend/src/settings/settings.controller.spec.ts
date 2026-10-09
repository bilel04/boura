import 'reflect-metadata';
import { ExecutionContext, RequestMethod } from '@nestjs/common';
import { METHOD_METADATA, GUARDS_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { Reflector } from '@nestjs/core';
import { IS_PUBLIC_KEY } from '../auth/decorators/public.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Role } from '../users/entities/user.entity';
import { SettingsAdminController, SettingsPublicController } from './settings.controller';

describe('Contrôleurs de réglages — contrôle d\'accès', () => {
  const reflector = new Reflector();
  const rolesGuard = new RolesGuard(reflector);

  function contextFor(
    controller: typeof SettingsAdminController,
    handler: (...args: never[]) => unknown,
    role: Role,
  ): ExecutionContext {
    return {
      getHandler: () => handler,
      getClass: () => controller,
      switchToHttp: () => ({ getRequest: () => ({ user: { role } }) }),
    } as unknown as ExecutionContext;
  }

  const adminRoutes = [
    ['GET', SettingsAdminController.prototype.getAdmin],
    ['PATCH', SettingsAdminController.prototype.update],
  ] as const;

  it('protège le contrôleur admin par le JWT puis par les rôles', () => {
    expect(Reflect.getMetadata(PATH_METADATA, SettingsAdminController)).toBe('admin/settings');
    expect(Reflect.getMetadata(GUARDS_METADATA, SettingsAdminController)).toEqual([
      JwtAuthGuard,
      RolesGuard,
    ]);
  });

  it.each(adminRoutes)('%s /admin/settings est refusé à un fleuriste', (_method, handler) => {
    expect(rolesGuard.canActivate(contextFor(SettingsAdminController, handler, Role.FLEURISTE))).toBe(
      false,
    );
  });

  it.each(adminRoutes)('%s /admin/settings est autorisé à un administrateur', (_method, handler) => {
    expect(rolesGuard.canActivate(contextFor(SettingsAdminController, handler, Role.ADMIN))).toBe(true);
  });

  it('expose les verbes attendus sur le contrôleur admin', () => {
    expect(Reflect.getMetadata(METHOD_METADATA, SettingsAdminController.prototype.getAdmin)).toBe(
      RequestMethod.GET,
    );
    expect(Reflect.getMetadata(METHOD_METADATA, SettingsAdminController.prototype.update)).toBe(
      RequestMethod.PATCH,
    );
  });

  it('laisse GET /settings public, sans exposer de route d\'écriture', () => {
    expect(Reflect.getMetadata(IS_PUBLIC_KEY, SettingsPublicController.prototype.getPublic)).toBe(true);
    expect(Reflect.getMetadata(PATH_METADATA, SettingsPublicController)).toBe('settings');
    expect(Object.getOwnPropertyNames(SettingsPublicController.prototype)).toEqual([
      'constructor',
      'getPublic',
    ]);
  });
});
