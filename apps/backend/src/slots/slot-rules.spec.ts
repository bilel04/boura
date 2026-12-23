import { webRefusal, weekdayOf } from './slot-rules';

const rules = { prepHours: 3, horizonDays: 60, cutoffHour: 14 };
// 23 h 30 UTC : à Tunis, on est déjà le 24 décembre
const lateEvening = new Date('2026-12-23T23:30:00Z');

describe('règles de réservation', () => {
  it('compte les dates à l’heure de Tunis', () => {
    expect(webRefusal('2026-12-23', '18:00', rules, true, lateEvening)).toBe('out-of-range');
    expect(webRefusal('2026-12-24', '09:00', rules, true, lateEvening)).toBeNull();
    expect(weekdayOf('2026-12-24')).toBe(4);
  });

  it('refuse un créneau trop proche, et le jour même après l’heure limite', () => {
    const morning = new Date('2026-12-24T07:00:00Z'); // 8 h à Tunis
    expect(webRefusal('2026-12-24', '09:00', rules, true, morning)).toBe('too-soon');
    expect(webRefusal('2026-12-24', '14:00', rules, true, morning)).toBeNull();
    expect(webRefusal('2026-12-24', '14:00', rules, false, morning)).toBe('same-day-closed');
    const afternoon = new Date('2026-12-24T13:00:00Z'); // 14 h
    expect(webRefusal('2026-12-24', '18:00', rules, true, afternoon)).toBe('same-day-closed');
  });
});
