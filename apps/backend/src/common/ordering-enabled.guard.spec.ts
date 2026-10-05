import { ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OrderingEnabledGuard } from './ordering-enabled.guard';

function guardWith(value: string | undefined): OrderingEnabledGuard {
  return new OrderingEnabledGuard({
    get: () => value,
  } as unknown as ConfigService);
}

describe('OrderingEnabledGuard', () => {
  it('lets the request through when ordering is open', () => {
    expect(guardWith('true').canActivate()).toBe(true);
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
