import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { OrderPayment } from '../orders/entities/order-payment.entity';
import { OrderRefund } from '../orders/entities/order-refund.entity';
import { Order } from '../orders/entities/order.entity';
import { CashJournalService } from './cash-journal.service';

const mockOrderPaymentsRepo = { createQueryBuilder: jest.fn() };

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
            createQueryBuilder: () => makeQb([]),
            // Ni remise de caisse ni argent chez un livreur ce jour-là
            manager: { createQueryBuilder: () => makeQb([]), query: () => Promise.resolve([{ total: '0' }]) },
          },
        },
      ],
    }).compile();
    service = module.get(CashJournalService);
  });

  describe('getDailyPayments()', () => {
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
