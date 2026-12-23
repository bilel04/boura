import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { map, Observable } from 'rxjs';
import { IS_PUBLIC_KEY } from '../../auth/decorators/public.decorator';

/** Champs internes à la boutique, jamais renvoyés par une route publique. */
export const PRIVATE_FIELDS = new Set([
  'stockQuantity',
  'stockAlertThreshold',
  'maxStock',
]);

export function stripPrivateFields(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stripPrivateFields);
  if (
    value === null ||
    typeof value !== 'object' ||
    value instanceof Date ||
    Buffer.isBuffer(value)
  ) {
    return value;
  }
  // Le prototype est conservé pour que ClassSerializerInterceptor s'applique encore
  const copy = Object.create(Object.getPrototypeOf(value) as object) as Record<
    string,
    unknown
  >;
  for (const [key, entry] of Object.entries(value)) {
    if (!PRIVATE_FIELDS.has(key)) copy[key] = stripPrivateFields(entry);
  }
  return copy;
}

@Injectable()
export class PublicResponseInterceptor implements NestInterceptor {
  constructor(private readonly reflector: Reflector) {}

  intercept(
    context: ExecutionContext,
    next: CallHandler,
  ): Observable<unknown> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    return isPublic
      ? next.handle().pipe(map(stripPrivateFields))
      : next.handle();
  }
}
