import { PaymentChoice } from '../../orders/entities/order.entity';
import { paymentInstructions } from './payment-request.template';

const transfer = {
  choice: PaymentChoice.BANK_TRANSFER, amountDue: 60, orderNumber: 'BOU-1', beneficiary: 'Boura', rib: '00 111',
};

describe('paymentInstructions, virement', () => {
  it('donne l’IBAN sous le RIB', () => {
    expect(paymentInstructions({ ...transfer, iban: 'TN59 0000' }).slice(2, 4)).toEqual(['RIB : 00 111', 'IBAN : TN59 0000']);
  });

  it.each([undefined, ''])('n’écrit aucune ligne IBAN quand il manque (%p)', (iban) => {
    expect(paymentInstructions({ ...transfer, iban }).join('\n')).not.toContain('IBAN');
  });

  it('ne donne pas l’IBAN pour un mandat', () => {
    const lines = paymentInstructions({ ...transfer, choice: PaymentChoice.MONEY_TRANSFER, iban: 'TN59 0000' });
    expect(lines.join('\n')).not.toContain('TN59');
  });
});
