import { OrderReceivedPayload, orderReceivedHtml, orderReceivedSubject, orderReceivedText, ReceivedPayment } from './order-received.template';

const dueAt = new Date('2026-12-25T17:00:00Z');
const cash: ReceivedPayment = { method: 'HANDOVER', cash: true };
const transfer: ReceivedPayment = { method: 'BANK_TRANSFER', beneficiary: 'Boura SARL', rib: '00 111', iban: 'TN59 0000', dueAt };
const mandate: ReceivedPayment = { method: 'MONEY_TRANSFER', beneficiary: 'Boura SARL', dueAt };
const shop: ReceivedPayment = { method: 'SHOP', shop: 'Boura Houmt Souk', address: 'Rue du Port\nHoumt Souk', dueAt };

const order = (changes: Partial<OrderReceivedPayload> = {}): OrderReceivedPayload => ({
  customerEmail: 'sarra@boura.test',
  customerName: 'Sarra Ben Ali',
  orderNumber: 'BR-2026-0147',
  items: [{ name: 'Jasmin de Djerba', quantity: 2, unitPrice: 30, subtotal: 60 }],
  amounts: { subtotal: 60, delivery: 10, discount: 0, total: 70, paid: 0, due: 70 },
  day: '2026-12-26',
  slot: 'de 10 h à 12 h',
  handover: { mode: 'delivery', address: '12, rue des Oliviers', zone: 'Midoun' },
  recipientName: null,
  payment: cash,
  imagesUrl: 'https://boura.tn/email',
  secureUrl: 'https://boura.tn/order-confirmation/BR-2026-0147#token=abc',
  contact: { phone: '+216 27 273 760', email: 'contact@boura.tn' },
  ...changes,
});

const both = (payload: OrderReceivedPayload) => [orderReceivedHtml(payload), orderReceivedText(payload)];

describe('E-mail « Commande reçue »', () => {
  it('a son objet et son seul bouton', () => {
    expect(orderReceivedSubject(order())).toBe('Nous avons bien reçu votre commande BR-2026-0147');
    const html = orderReceivedHtml(order());
    expect(html.match(/<a [^>]*href="https:\/\/boura\.tn\/order-confirmation/g)).toHaveLength(1);
    expect(html).toContain('Suivre ma commande');
  });

  it.each([
    ['en espèces', cash, 'Montant à régler en espèces à la remise : 70,000 TND', 'Paiement en espèces'],
    ['à la remise, saisie par l’équipe', { method: 'HANDOVER', cash: false }, 'Montant à régler à la remise : 70,000 TND', 'Paiement à la remise'],
    ['en boutique', shop, 'Montant à régler en boutique : 70,000 TND', 'Paiement en boutique'],
    ['par virement', transfer, 'les coordonnées pour votre virement de 70,000 TND', 'Paiement par virement'],
    ['par mandat', mandate, 'Mandat à envoyer et référence à saisir avant le vendredi 25 décembre à 18:00 (heure de Tunis)', 'Paiement par mandat'],
  ] as [string, ReceivedPayment, string, string][])('paiement %s', (_, payment, preheader, heading) => {
    const [html, text] = both(order({ payment }));
    expect(html).toContain(preheader);
    expect(html).toContain(heading);
    expect(text).toContain(heading.toUpperCase());
    expect(html).toContain('70,000 TND');
  });

  it.each([shop, transfer, mandate])('donne l’heure limite et l’annulation ($method)', (payment) => {
    for (const content of both(order({ payment }))) {
      expect(content).toContain('vendredi 25 décembre à 18:00 (heure de Tunis)');
      expect(content).toContain('la commande sera annulée');
    }
  });

  it('ne demande ni date limite ni annulation pour un paiement à la remise', () => {
    for (const content of both(order())) expect(content).not.toContain('annulée');
  });

  it('donne le motif, les frais à la charge du client, et aucune ligne IBAN quand il manque', () => {
    const [html, text] = both(order({ payment: transfer }));
    expect(html).toContain('TN59 0000');
    expect(text).toContain('IBAN (virement depuis l’étranger) : TN59 0000');
    for (const content of both(order({ payment: { ...transfer, iban: undefined } as ReceivedPayment }))) {
      expect(content).toContain('00 111');
      expect(content).not.toContain('IBAN');
    }
    expect(text).toContain('Indiquez BR-2026-0147 en motif du virement.');
    expect(html).toContain('BR-2026-0147</strong> en motif du virement.');
    for (const content of [html, text]) expect(content).toContain('le change et les frais sont à votre charge');
    expect(`${html}${text}`).not.toMatch(/BIC/);
  });

  it('parle du mandat sans référence ni bouton de déclaration', () => {
    for (const content of both(order({ payment: mandate }))) {
      expect(content).toContain('saisissez la référence sur la page de suivi. Ne l’envoyez pas par e-mail.');
      expect(content).not.toContain('Déclarer');
    }
  });

  it('date la saisie de la référence du mandat, pas seulement son envoi', () => {
    const [html, text] = both(order({ payment: mandate }));
    expect(html).toContain('Mandat envoyé et référence saisie avant le');
    expect(text).toContain('MANDAT ENVOYÉ ET RÉFÉRENCE SAISIE AVANT LE : vendredi 25 décembre à 18:00');
    for (const content of [html, text]) expect(content).toContain('Sans la référence saisie avant cette date');
  });

  it('reprend en pied de page les coordonnées reçues, échappées', () => {
    const [html, text] = both(order({ contact: { phone: '+216 11 222 333', email: 'a&b@boura.tn' } }));
    expect(html).toContain('href="tel:+21611222333"');
    expect(html).toContain('mailto:a&amp;b@boura.tn');
    expect(text).toContain('+216 11 222 333 · a&b@boura.tn');
  });

  it('livraison : montre l’étape « En route », l’adresse et la personne qui reçoit', () => {
    const [html, text] = both(order({ recipientName: 'Amel Ben Salah' }));
    expect(html).toContain('etape-en-route-a-venir.png');
    expect(text).toContain('Suivi : [Reçue] > Confirmée > En préparation > En route > Remise');
    expect(text).toContain('LIVRAISON\nDate : samedi 26 décembre 2026\nCréneau : de 10 h à 12 h\nDestinataire : Amel Ben Salah\nAdresse : 12, rue des Oliviers, Midoun');
  });

  it('retrait : ni « En route » ni frais, la boutique et ses lignes d’adresse', () => {
    const [html, text] = both(order({
      handover: { mode: 'pickup', shop: 'Boura Midoun', address: 'Midoun Center\nDjerba' },
      amounts: { subtotal: 60, delivery: 0, discount: 0, total: 60, paid: 0, due: 60 },
    }));
    expect(html).not.toContain('en-route');
    expect(text).not.toContain('En route');
    expect(html).toContain('Boura Midoun<br>Midoun Center<br>Djerba');
    expect(text).toContain('Boutique : Boura Midoun, Midoun Center, Djerba');
    expect(text).not.toContain('Livraison :');
    expect(text).not.toContain('Destinataire');
  });

  it('montre la remise et l’acompte, et demande le reste', () => {
    const [html, text] = both(order({ amounts: { subtotal: 60, delivery: 10, discount: 5, total: 65, paid: 20, due: 45 } }));
    expect(text).toContain('Remise : - 5,000 TND\nTOTAL : 65,000 TND\nAcompte reçu : - 20,000 TND\nReste à payer : 45,000 TND');
    expect(text).toContain('Montant à préparer : 45,000 TND');
    expect(html).toContain('Acompte reçu');
    expect(html).toContain('à la remise : 45,000 TND');
  });

  it('ne demande rien quand tout est réglé', () => {
    const [html, text] = both(order({ amounts: { subtotal: 60, delivery: 10, discount: 0, total: 70, paid: 70, due: 0 } }));
    expect(text).toContain('Déjà réglé : - 70,000 TND');
    expect(text).not.toContain('PAIEMENT');
    expect(html).not.toContain('/paiement-');
  });

  it('réservation sans prix : ni articles, ni total, ni paiement', () => {
    const [html, text] = both(order({ items: [], amounts: null }));
    expect(html).not.toContain('Votre commande</h2>');
    expect(text).not.toContain('VOTRE COMMANDE');
    expect(`${html}${text}`).not.toContain('TND');
    expect(text).toContain('LIVRAISON');
  });

  it('échappe tout ce qui a été saisi', () => {
    const attack = '<script>x</script>';
    const html = orderReceivedHtml(order({
      customerName: attack,
      items: [{ name: attack, quantity: 1, unitPrice: 1, subtotal: 1 }],
      handover: { mode: 'delivery', address: attack, zone: attack },
      recipientName: attack,
      payment: { method: 'BANK_TRANSFER', beneficiary: attack, rib: attack, iban: attack, dueAt },
    }));
    expect(html).not.toContain('<script');
    expect(html.match(/&lt;script&gt;/g)!.length).toBeGreaterThanOrEqual(7);
  });

  it('affiche la photo seulement quand l’article en a une', () => {
    const items = [
      { name: 'Avec', quantity: 1, unitPrice: 1, subtotal: 1, image: 'https://stockage.test/a.webp' },
      { name: 'Sans', quantity: 1, unitPrice: 1, subtotal: 1 },
    ];
    const html = orderReceivedHtml(order({ items }));
    // Une version pour Outlook, une pour les autres : une seule est lue
    expect(html.match(/a\.webp/g)).toHaveLength(2);
    expect(html).toContain('object-fit:cover');
    expect(html).toContain('colspan="2"');
    expect(orderReceivedHtml(order())).not.toContain('colspan');
  });

  it.each([cash, shop, transfer, mandate])('ne garde aucun marqueur de maquette et reste identique le lendemain ($method)', (payment) => {
    jest.useFakeTimers();
    try {
      jest.setSystemTime(new Date('2026-12-20T10:00:00Z'));
      const first = both(order({ payment }));
      jest.setSystemTime(new Date('2027-01-02T23:00:00Z'));
      expect(both(order({ payment }))).toEqual(first);
      expect(first.join('')).not.toMatch(/DEBUT|FIN:|\{\{|undefined|NaN/);
    } finally {
      jest.useRealTimers();
    }
  });
});
