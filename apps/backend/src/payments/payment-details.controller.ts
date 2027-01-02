import { Body, Controller, Get, Patch, Query } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { SettingsService } from '../settings/settings.service';
import { DeliverySlot } from '../slots/entities/delivery-slot.entity';
import { paymentDueAt } from './payment-due';
import { ApiOkResponse } from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Public } from '../auth/decorators/public.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role, User } from '../users/entities/user.entity';
import { PaymentDetailsDto, PaymentOptionsDto, PaymentOptionsQueryDto, UpdatePaymentDetailsDto } from './dto/payment-details.dto';
import { PaymentDetailsService } from './payment-details.service';

@Controller('payment-options')
export class PaymentOptionsController {
  constructor(
    private readonly details: PaymentDetailsService,
    private readonly settings: SettingsService,
    private readonly dataSource: DataSource,
  ) {}

  // Des oui ou non seulement : le RIB ne se lit qu'avec le lien de suivi d'une commande
  @Public()
  @Get()
  @ApiOkResponse({ type: PaymentOptionsDto })
  async options(@Query() { date, slotId }: PaymentOptionsQueryDto): Promise<PaymentOptionsDto> {
    const { beneficiary, rib, mandate } = await this.details.get();
    const { paymentHours, prepHours } = await this.settings.getAll();
    const slot = date && slotId
      ? await this.dataSource.manager.findOne(DeliverySlot, { where: { id: slotId, isActive: true } })
      : null;
    return {
      bankTransfer: Boolean(beneficiary && rib),
      moneyTransfer: Boolean(beneficiary && mandate),
      paymentHours,
      // L'échéance qu'aurait une commande passée maintenant ; `null` si le créneau est trop proche
      ...(slot && { dueAt: paymentDueAt(date!, slot.startTime, { paymentHours, prepHours }) }),
    };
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
  update(@Body() dto: UpdatePaymentDetailsDto, @CurrentUser() user: User): Promise<PaymentDetailsDto> {
    return this.details.update(dto, user.id);
  }
}
