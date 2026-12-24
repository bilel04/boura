import { Body, Controller, Get, Patch } from '@nestjs/common';
import { ApiOkResponse } from '@nestjs/swagger';
import { Public } from '../auth/decorators/public.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '../users/entities/user.entity';
import { PaymentDetailsDto, PaymentOptionsDto, UpdatePaymentDetailsDto } from './dto/payment-details.dto';
import { PaymentDetailsService } from './payment-details.service';

@Controller('payment-options')
export class PaymentOptionsController {
  constructor(private readonly details: PaymentDetailsService) {}

  // Des oui ou non seulement : le RIB ne se lit qu'avec le lien de suivi d'une commande
  @Public()
  @Get()
  @ApiOkResponse({ type: PaymentOptionsDto })
  async options(): Promise<PaymentOptionsDto> {
    const { beneficiary, rib } = await this.details.get();
    return { bankTransfer: Boolean(beneficiary && rib), moneyTransfer: Boolean(beneficiary) };
  }
}

@Controller('admin/payment-details')
@Roles(Role.ADMIN)
export class PaymentDetailsController {
  constructor(private readonly details: PaymentDetailsService) {}

  @Get()
  @ApiOkResponse({ type: PaymentDetailsDto })
  get(): Promise<PaymentDetailsDto> {
    return this.details.get();
  }

  @Patch()
  @ApiOkResponse({ type: PaymentDetailsDto })
  update(@Body() dto: UpdatePaymentDetailsDto): Promise<PaymentDetailsDto> {
    return this.details.update(dto);
  }
}
