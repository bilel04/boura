import { BadRequestException } from '@nestjs/common';
import type { PaymentDetailsDto } from '../payments/dto/payment-details.dto';
import { DeliveryType, PaymentChoice } from './entities/order.entity';

/** Ce que le site a le droit de proposer. L'écran n'est pas cru : l'API contrôle. */
export function assertChoiceAllowed(
  choice: PaymentChoice,
  order: { deliveryType: DeliveryType; isGift: boolean },
  details: PaymentDetailsDto,
): void {
  if (choice === PaymentChoice.CASH && order.isGift && order.deliveryType === DeliveryType.LIVRAISON) {
    throw new BadRequestException('Un cadeau livré se paie avant la livraison : le destinataire n’a rien à régler');
  }
  if (choice === PaymentChoice.BANK_TRANSFER && !(details.beneficiary && details.rib)) {
    throw new BadRequestException('Le virement bancaire n’est pas proposé pour le moment');
  }
  if (choice === PaymentChoice.MONEY_TRANSFER && !(details.beneficiary && details.mandate)) {
    throw new BadRequestException('Le paiement par mandat n’est pas proposé pour le moment');
  }
}
