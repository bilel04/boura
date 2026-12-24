import { ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { OrderingEnabledGuard } from './ordering-enabled.guard';

function guardWith(
  value: string | undefined,
  siteValue?: string,
): OrderingEnabledGuard {
  const env: Record<string, string | undefined> = {
    ORDERING_ENABLED: value,
    NEXT_PUBLIC_ORDERING_ENABLED: siteValue,
  };
  return new OrderingEnabledGuard({
    get: (key: string) => env[key],
  } as unknown as ConfigService);
}

describe('OrderingEnabledGuard', () => {
  it('lets the request through when ordering is open', () => {
    expect(guardWith('true').canActivate()).toBe(true);
  });

  it("follows the site's flag when its own is not set", () => {
    expect(guardWith(undefined, 'true').canActivate()).toBe(true);
  });

  it("lets its own flag win over the site's", () => {
    expect(() => guardWith('false', 'true').canActivate()).toThrow(
      ServiceUnavailableException,
    );
  });

  it.each([undefined, '', 'false', 'TRUE', '1'])(
    'answers 503 when ORDERING_ENABLED is %p',
    (value) => {
      expect(() => guardWith(value).canActivate()).toThrow(
        ServiceUnavailableException,
      );
    },
  );
});

// Refermer l'interrupteur ne doit couper ni le suivi, ni l'atelier, ni la tournée
it('ne ferme que la création d’une commande', () => {
  const root = join(__dirname, '..');
  const guarded = readdirSync(root, { recursive: true, encoding: 'utf8' })
    .filter((file) => file.endsWith('.ts') && !file.endsWith('.spec.ts') && file !== join('common', 'ordering-enabled.guard.ts'))
    .flatMap((file) =>
      [...readFileSync(join(root, file), 'utf8').matchAll(/@UseGuards\([^)]*OrderingEnabledGuard[^)]*\)\s*(@\w+\([^)]*\))/g)]
        .map((match) => `${file.replaceAll('\\', '/')} ${match[1]}`));
  expect(guarded).toEqual(['orders/orders.controller.ts @Post()']);
});
