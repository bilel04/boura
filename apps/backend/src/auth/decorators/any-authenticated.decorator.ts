import { SetMetadata } from '@nestjs/common';

export const ANY_AUTHENTICATED_KEY = 'anyAuthenticated';

/** Route ouverte à tout compte connecté, quel que soit son rôle. */
export const AnyAuthenticated = () => SetMetadata(ANY_AUTHENTICATED_KEY, true);
