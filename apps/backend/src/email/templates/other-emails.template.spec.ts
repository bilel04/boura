import { contactConfirmationHtml } from './contact-confirmation.template';
import { contactEmailHtml } from './contact-email.template';
import { dataExportHtml } from './data-export.template';
import { orderConfirmationHtml, OrderConfirmationPayload } from './order-confirmation.template';
import { orderMessageHtml, OrderMessagePayload } from './order-message.template';
import { paymentRequestHtml, PaymentRequestPayload } from './payment-request.template';

const brand = { imagesUrl: 'https://boura.tn/email', contact: { phone: '+216 27 273 760', email: 'contact@boura.tn' } };
const buyer = { customerEmail: 'a@boura.test', customerName: '<b>Amel</b>', orderNumber: 'BR-2026-0147', secureUrl: 'https://boura.tn/c' };
const at = new Date('2026-12-25T17:00:00Z');
const contact = { name: '<b>Amel</b>', email: 'a@boura.test', phone: '', subject: 'Question', message: 'Une ligne\n<b>autre</b>' };

const confirmation: OrderConfirmationPayload = {
  ...brand, ...buyer,
  items: [{ name: 'Bouquet Jasmin', quantity: 1, unitPrice: 60, subtotal: 60 }],
  amounts: { subtotal: 60, delivery: 10, discount: 0, total: 70, paid: 0, due: 70 },
  day: '2026-12-26', slot: 'de 10 h à 12 h', recipientName: null,
  handover: { mode: 'delivery', address: '12, rue des Oliviers', zone: 'Midoun' },
};

const message: OrderMessagePayload = {
  ...brand, ...buyer,
  title: 'Commande en route', status: 'En route', lines: ['Votre commande n° 0147 est en route.'],
  step: { current: 'en-route', delivery: true },
};

const reminder: PaymentRequestPayload = {
  ...brand, ...buyer, kind: 'REMINDER', amountDue: 70,
  payment: { method: 'BANK_TRANSFER', beneficiary: 'Boura', rib: '00 111', dueAt: at },
};

const all = () => ({
  confirmation: orderConfirmationHtml(confirmation),
  enRoute: orderMessageHtml(message),
  rappel: paymentRequestHtml(reminder),
  contact: contactEmailHtml(contact, at, brand),
  accuse: contactConfirmationHtml(contact, at, brand),
  export: dataExportHtml('https://boura.tn/export#token=abc', at, brand),
});

describe('les autres e-mails sur le socle', () => {
  it('ont tous l’en-tête et le pied de page à la charte, sans HTML venu d’une saisie', () => {
    for (const html of Object.values(all())) {
      expect(html).toContain('https://boura.tn/email/logo.png');
      expect(html).toContain('Boura, fleuriste à Djerba');
      expect(html).not.toContain('<b>');
    }
  });

  it('ne parlent d’une commande que lorsqu’il y en a une', () => {
    const { contact: toShop, accuse, export: exported } = all();
    for (const html of [toShop, accuse, exported]) expect(html).not.toMatch(/Commande <strong|sur votre commande/);
  });

  it('montrent sur la frise les étapes faites et l’étape atteinte', () => {
    const { confirmation: confirmed, enRoute } = all();
    expect(confirmed).toContain('etape-recue-faite.png');
    expect(confirmed).toContain('etape-confirmee-active.png');
    expect(enRoute).toContain('etape-preparation-faite.png');
    expect(enRoute).toContain('etape-en-route-active.png');
    expect(enRoute).toContain('etape-remise-a-venir.png');
  });

  it('n’ont pas de frise après une annulation', () => {
    expect(orderMessageHtml({ ...message, title: 'Commande annulée', step: undefined })).not.toContain('/etape-');
  });
});
