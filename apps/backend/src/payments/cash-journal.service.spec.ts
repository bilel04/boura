import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { OrderPayment } from '../orders/entities/order-payment.entity';
import { OrderRefund } from '../orders/entities/order-refund.entity';
import { Order } from '../orders/entities/order.entity';
import { CashJournalService } from './cash-journal.service';
import { Shop } from '../common/shop';

const mockOrderPaymentsRepo = { createQueryBuilder: jest.fn() };
const findUsers = jest.fn();
const findRefunds = jest.fn((): unknown[] => []);

function makeQb(rows: unknown[]) {
  const qb = {
    innerJoinAndSelect: jest.fn().mockReturnThis(),
    leftJoin: jest.fn().mockReturnThis(),
    addSelect: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    addOrderBy: jest.fn().mockReturnThis(),
    getMany: jest.fn().mockResolvedValue(rows),
  };
  return qb;
}

const makeOrder = (overrides: Partial<Order>) =>
  ({ id: 'order-uuid', paidAmount: 0, depositAmount: 0, ...overrides }) as Order;

describe('CashJournalService', () => {
  let service: CashJournalService;

  beforeEach(async () => {
    jest.clearAllMocks();
    const module = await Test.createTestingModule({
      providers: [
        CashJournalService,
        { provide: getRepositoryToken(OrderPayment), useValue: mockOrderPaymentsRepo },
        {
          provide: getRepositoryToken(OrderRefund),
          useValue: {
            createQueryBuilder: () => makeQb(findRefunds()),
            // Ni remise de caisse ni argent chez un livreur ce jour-là
            manager: { createQueryBuilder: () => makeQb([]), find: findUsers, query: () => Promise.resolve([{ total: '0' }]) },
          },
        },
      ],
    }).compile();
    service = module.get(CashJournalService);
  });

  describe('getDailyPayments()', () => {
    it.each([['MANDAT_POSTE', 40], ['D17', 0]])('%s compte %i TND dans la caisse', async (paymentMethod, inTill) => {
      const order = makeOrder({ finalAmount: 40, paidAmount: 40, totalAmount: 40 });
      mockOrderPaymentsRepo.createQueryBuilder.mockReturnValue(makeQb([{
        order, orderId: order.id, amount: 40, paidAt: new Date(), shop: Shop.MIDOUN,
        paymentType: 'PAYMENT', paymentStatus: 'PAID', paymentMethod,
      }]));
      const result = await service.getDailyPayments('2026-10-01');
      expect(result.cashBoxes.find((box) => box.shop === Shop.MIDOUN)?.cashIn).toBe(inTill);
    });

    it('nomme qui a saisi un encaissement ou un remboursement, et laisse vide l’historique', async () => {
      const order = makeOrder({ finalAmount: 40, paidAmount: 40, totalAmount: 40 });
      const paid = { order, orderId: order.id, amount: 20, shop: Shop.MIDOUN, paymentType: 'PAYMENT', paymentStatus: 'PAID', paymentMethod: 'CASH' };
      mockOrderPaymentsRepo.createQueryBuilder.mockReturnValue(makeQb([
        { ...paid, id: 'new', paidAt: new Date('2026-10-01T10:00:00Z'), createdBy: 'sana' },
        { ...paid, id: 'old', paidAt: new Date('2026-10-01T09:00:00Z'), createdBy: null },
      ]));
      const refunded = { order, orderId: order.id, amount: 5, shop: Shop.MIDOUN, refundedAt: new Date('2026-10-01T11:00:00Z') };
      findRefunds.mockReturnValueOnce([
        { ...refunded, id: 'r-new', createdBy: 'mehdi' },
        { ...refunded, id: 'r-old', createdBy: null },
      ]);
      findUsers.mockResolvedValue([{ id: 'sana', name: 'Sana' }, { id: 'mehdi', name: 'Mehdi' }]);
      const result = await service.getDailyPayments('2026-10-01');
      expect(result.orders[0].paymentHistory.map((p) => [p.id, p.recordedByName])).toEqual([['new', 'Sana'], ['old', null]]);
      expect(result.refunds.map((r) => [r.id, r.recordedByName])).toEqual([['r-new', 'Mehdi'], ['r-old', null]]);
    });

    it.each([[110, 110, 0], [0, 0, 0], [110, 90, 20]])(
      'sépare le montant du jour du solde cumulé (%i, %i)',
      async (finalAmount, paidAmount, remainingAmount) => {
        const order = makeOrder({ finalAmount, paidAmount, totalAmount: 110 });
        mockOrderPaymentsRepo.createQueryBuilder.mockReturnValue(makeQb([{
          order, orderId: order.id, amount: 80, paidAt: new Date(),
          paymentType: 'PAYMENT', paymentStatus: 'PAID', discountAmount: 5,
        }]));
        const result = await service.getDailyPayments('2026-10-01');
        expect(result.totalCollected).toBe(75);
        expect(result.orders[0].paymentHistory[0].amount).toBe(75);
        expect(result.orders[0]).toMatchObject({ finalAmount, remainingAmount });
      },
    );
  });
});
