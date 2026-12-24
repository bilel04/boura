import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { DataSource, IsNull, Not } from 'typeorm';
import { OrderPayment } from '../orders/entities/order-payment.entity';
import { User } from '../users/entities/user.entity';
import { CourierCashDto, CreateHandoverDto, HandoverDto } from './dto/handover.dto';
import { CashHandover } from './entities/cash-handover.entity';
import { PaymentsService } from './payments.service';

const cents = (amount: number) => Math.round(amount * 100);
const held = (payment: Pick<OrderPayment, 'amount' | 'discountAmount'>) =>
  cents(payment.amount) - cents(payment.discountAmount ?? 0);

export function toHandoverDto(handover: CashHandover, names: Map<string, string>): HandoverDto {
  return {
    id: handover.id,
    courierId: handover.courierId,
    courierName: names.get(handover.courierId) ?? '',
    shop: handover.shop,
    expectedAmount: handover.expectedAmount,
    countedAmount: handover.countedAmount,
    gap: (cents(handover.countedAmount) - cents(handover.expectedAmount)) / 100,
    note: handover.note ?? null,
    receivedByName: names.get(handover.receivedBy) ?? '',
    receivedAt: handover.receivedAt,
  };
}

/** L'argent que détiennent les livreurs, et sa remise à une boutique. */
@Injectable()
export class HandoversService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly payments: PaymentsService,
  ) {}

  /** Quiconque détient de l'argent, même coupé ou passé à un autre rôle. */
  async pending(): Promise<CourierCashDto[]> {
    const rows = await this.dataSource.getRepository(OrderPayment).find({
      where: { courierId: Not(IsNull()), handoverId: IsNull() },
      relations: { order: true, courier: true },
      select: {
        id: true, orderId: true, amount: true, discountAmount: true, paidAt: true, courierId: true,
        order: { id: true, orderNumber: true },
        courier: { id: true, name: true },
      },
      order: { paidAt: 'ASC' },
    });
    const byCourier = new Map<string, CourierCashDto>();
    for (const row of rows) {
      const courierId = row.courierId!;
      const cash = byCourier.get(courierId) ?? { courierId, courierName: row.courier!.name, total: 0, payments: [] };
      cash.total = (cents(cash.total) + held(row)) / 100;
      cash.payments.push({
        id: row.id, orderId: row.orderId, orderNumber: row.order.orderNumber,
        amount: held(row) / 100, paidAt: row.paidAt,
      });
      byCourier.set(courierId, cash);
    }
    return [...byCourier.values()].sort((a, b) => a.courierName.localeCompare(b.courierName, 'fr'));
  }

  /** La remise solde tout ce que détient le livreur, ou rien. */
  async create(dto: CreateHandoverDto, userId: string): Promise<HandoverDto> {
    const handover = await this.dataSource.transaction(async (manager) => {
      // Ce verrou retient aussi les encaissements de ce livreur : le total ne bouge plus
      const courier = await manager.findOne(User, { where: { id: dto.courierId }, lock: { mode: 'pessimistic_write' } });
      if (!courier) throw new NotFoundException('Livreur introuvable');
      const existing = await manager.findOne(CashHandover, { where: { requestId: dto.requestId } });
      if (existing) {
        if (existing.courierId !== dto.courierId || existing.shop !== dto.shop
          || cents(existing.countedAmount) !== cents(dto.countedAmount)) {
          throw new ConflictException('Cette remise est déjà enregistrée avec un autre montant');
        }
        return existing;
      }
      const rows = await manager.find(OrderPayment, { where: { courierId: dto.courierId, handoverId: IsNull() } });
      const total = rows.reduce((sum, row) => sum + held(row), 0);
      if (total === 0 || total !== cents(dto.expectedAmount)) {
        throw new ConflictException('Le total a changé : un encaissement a été ajouté ou la remise est déjà enregistrée');
      }
      if (cents(dto.countedAmount) !== total && !dto.note) {
        throw new BadRequestException('Expliquez l’écart');
      }
      const created = await manager.save(manager.create(CashHandover, {
        courierId: dto.courierId,
        shop: dto.shop,
        expectedAmount: total / 100,
        countedAmount: dto.countedAmount,
        note: dto.note || null,
        receivedBy: userId,
        requestId: dto.requestId,
      }));
      await this.payments.settle(manager, rows.map((row) => row.id), created.id);
      return manager.findOneByOrFail(CashHandover, { id: created.id });
    });
    const users = await this.dataSource.getRepository(User).find({
      where: [{ id: handover.courierId }, { id: handover.receivedBy }], select: { id: true, name: true },
    });
    return toHandoverDto(handover, new Map(users.map((user) => [user.id, user.name])));
  }
}
