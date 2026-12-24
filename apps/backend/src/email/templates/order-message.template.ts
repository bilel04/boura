import { esc } from './esc';

export interface OrderMessagePayload {
  customerEmail: string;
  customerName: string;
  orderNumber: string;
  title: string;
  lines: string[];
  secureUrl: string;
}

export function orderMessageText(p: OrderMessagePayload): string {
  return [
    `Bonjour ${p.customerName},`,
    '',
    ...p.lines,
    '',
    `Suivre votre commande : ${p.secureUrl}`,
    '',
    'Boura, fleuriste à Djerba',
  ].join('\n');
}

export function orderMessageHtml(p: OrderMessagePayload): string {
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; background-color: #f4f4f4; margin: 0; padding: 0;">
  <div style="max-width: 600px; margin: 20px auto; background: white; border-radius: 8px; overflow: hidden;">
    <div style="background: #277475; color: white; padding: 24px 20px; text-align: center;">
      <h1 style="margin: 0; font-size: 22px;">${esc(p.title)}</h1>
      <p style="margin: 6px 0 0;">Commande ${esc(p.orderNumber)}</p>
    </div>
    <div style="padding: 24px 20px;">
      <p>Bonjour ${esc(p.customerName)},</p>
      ${p.lines.map((line) => `<p style="margin: 6px 0;">${esc(line)}</p>`).join('\n      ')}
      <p style="text-align: center; margin-top: 24px;">
        <a href="${p.secureUrl}" style="display: inline-block; background: #277475; color: white; padding: 14px 32px; text-decoration: none; border-radius: 25px; font-weight: bold;">Suivre ma commande</a>
      </p>
    </div>
    <div style="background: #f9f9f9; padding: 16px; text-align: center; font-size: 12px; color: #777;">Boura - Fleuriste à Djerba Tunisie</div>
  </div>
</body>
</html>`;
}
