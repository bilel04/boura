import { Bouquet, BouquetStatus } from './entities/bouquet.entity';

describe('Bouquet.deliverableToday', () => {
  const bouquet = (fields: Partial<Bouquet>) => Object.assign(new Bouquet(), fields);

  afterEach(() => {
    jest.useRealTimers();
  });

  // 10:00 à Tunis (UTC+1) ; l'heure limite par défaut est 14:00
  const morning = () => jest.useFakeTimers({ now: new Date('2026-10-06T09:00:00Z') });
  const afternoon = () => jest.useFakeTimers({ now: new Date('2026-10-06T13:00:00Z') });

  it('est vrai : interrupteur actif, disponible, avant l\'heure limite', () => {
    morning();
    expect(
      bouquet({ sameDayDelivery: true, status: BouquetStatus.AVAILABLE }).deliverableToday,
    ).toBe(true);
  });

  it('est faux après l\'heure limite, sans action manuelle', () => {
    afternoon();
    expect(
      bouquet({ sameDayDelivery: true, status: BouquetStatus.AVAILABLE }).deliverableToday,
    ).toBe(false);
  });

  it('est faux sans interrupteur', () => {
    morning();
    expect(
      bouquet({ sameDayDelivery: false, status: BouquetStatus.AVAILABLE }).deliverableToday,
    ).toBe(false);
  });

  it.each([BouquetStatus.OUT_OF_STOCK, BouquetStatus.ON_ORDER])(
    'est faux pour un bouquet %s, même avec l\'interrupteur actif',
    (status) => {
      morning();
      expect(bouquet({ sameDayDelivery: true, status }).deliverableToday).toBe(false);
    },
  );

  it('utilise l\'heure limite renseignée par le service, au lieu de celle par défaut', () => {
    afternoon(); // 14:00 à Tunis
    const fields = { sameDayDelivery: true, status: BouquetStatus.AVAILABLE };
    expect(bouquet({ ...fields, sameDayCutoffHour: 16 }).deliverableToday).toBe(true);
    expect(bouquet({ ...fields, sameDayCutoffHour: 14 }).deliverableToday).toBe(false);
    expect(bouquet({ ...fields, sameDayCutoffHour: 0 }).deliverableToday).toBe(false);
  });
});
