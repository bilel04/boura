export const SHOP_TIME_ZONE = 'Africa/Tunis';

const shopDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: SHOP_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export function shopDay(now = new Date()): string {
  const parts = shopDate.formatToParts(now);
  const year = parts.find((part) => part.type === 'year')?.value;
  const month = parts.find((part) => part.type === 'month')?.value;
  const day = parts.find((part) => part.type === 'day')?.value;
  return `${year}-${month}-${day}`;
}

// Les colonnes created_at et paid_at contiennent des timestamps UTC sans fuseau.
export function utcStartOfShopDaySql(dateExpression: string): string {
  return `(((${dateExpression})::date::timestamp AT TIME ZONE '${SHOP_TIME_ZONE}') AT TIME ZONE 'UTC')`;
}
