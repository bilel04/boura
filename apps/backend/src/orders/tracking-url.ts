import { ConfigService } from '@nestjs/config';
import { primaryOrigin } from '../common/origins';
import type { Order } from './entities/order.entity';

/** Le lien de suivi : le jeton reste dans le fragment, hors des journaux. */
export function trackingUrl(config: ConfigService, order: Pick<Order, 'orderNumber' | 'verificationToken'>): string {
  const clientUrl = primaryOrigin(config.get<string>('FRONTEND_CLIENT_URL'));
  return `${clientUrl}/order-confirmation/${order.orderNumber}#token=${order.verificationToken}`;
}
