import { DeliveryType } from '../../orders/entities/order.entity';
import { OrderConfirmationPayload } from '../email.service';
import { esc } from './esc';

export function orderConfirmationHtml(p: OrderConfirmationPayload): string {
  const isLivraison = p.deliveryType === DeliveryType.LIVRAISON;
  const deliveryDateStr = new Date(p.deliveryDate).toLocaleDateString('fr-TN', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
  });

  const itemsRows = p.items.map(item => `
    <tr>
      <td style="padding: 10px; border-bottom: 1px solid #f0f0f0;">${esc(item.bouquetName)}</td>
      <td style="padding: 10px; border-bottom: 1px solid #f0f0f0; text-align: center;">${item.quantity}</td>
      <td style="padding: 10px; border-bottom: 1px solid #f0f0f0; text-align: right;">${item.unitPrice.toFixed(3)} TND</td>
      <td style="padding: 10px; border-bottom: 1px solid #f0f0f0; text-align: right;">${item.subtotal.toFixed(3)} TND</td>
    </tr>
  `).join('');

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="font-family: Arial, sans-serif; color: #333; margin: 0; padding: 0; background-color: #f4f4f4;">
  <div style="max-width: 600px; margin: 20px auto; background: white; border-radius: 8px; overflow: hidden; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">

    <div style="background: linear-gradient(135deg, #277475 0%, #1d4f2f 100%); color: white; padding: 30px 20px; text-align: center;">
      <h1 style="margin: 0 0 8px; font-size: 26px;">&#10003; Commande confirmée !</h1>
      <p style="margin: 0; opacity: 0.9; font-size: 15px;">Merci pour votre confiance, ${esc(p.customerName)}</p>
    </div>

    <div style="padding: 30px 24px;">
      <div style="background: #f0f7f4; border: 2px solid #277475; border-radius: 8px; padding: 16px 20px; margin-bottom: 24px; text-align: center;">
        <p style="margin: 0; font-size: 13px; color: #555;">Numéro de commande</p>
        <p style="margin: 4px 0 0; font-size: 22px; font-weight: bold; color: #277475; letter-spacing: 1px;">${esc(p.orderNumber)}</p>
      </div>

      <h3 style="color: #277475; margin: 0 0 12px;">Articles commandés</h3>
      <table style="width: 100%; border-collapse: collapse; margin-bottom: 24px;">
        <thead>
          <tr style="background: #f9f9f9;">
            <th style="padding: 10px; text-align: left; font-size: 13px; color: #777;">Article</th>
            <th style="padding: 10px; text-align: center; font-size: 13px; color: #777;">Qté</th>
            <th style="padding: 10px; text-align: right; font-size: 13px; color: #777;">Prix unit.</th>
            <th style="padding: 10px; text-align: right; font-size: 13px; color: #777;">Sous-total</th>
          </tr>
        </thead>
        <tbody>${itemsRows}</tbody>
      </table>

      <div style="border-top: 2px solid #e0e0e0; padding-top: 16px; margin-bottom: 24px;">
        <table style="width: 100%; border-collapse: collapse;">
          <tr>
            <td style="color: #555; padding: 6px 0;">Sous-total articles</td>
            <td style="text-align: right; padding: 6px 0;">${p.itemsAmount.toFixed(3)} TND</td>
          </tr>
          ${isLivraison ? `<tr>
            <td style="color: #555; padding: 6px 0;">Frais de livraison</td>
            <td style="text-align: right; padding: 6px 0;">${p.deliveryPrice.toFixed(3)} TND</td>
          </tr>` : ''}
          ${p.discountAmount > 0 ? `<tr>
            <td style="color: #555; padding: 6px 0;">Remise</td>
            <td style="text-align: right; padding: 6px 0;">-${p.discountAmount.toFixed(3)} TND</td>
          </tr>` : ''}
          <tr style="border-top: 1px solid #e0e0e0;">
            <td style="font-weight: bold; font-size: 16px; padding: 10px 0 6px;">Total</td>
            <td style="text-align: right; font-weight: bold; font-size: 16px; color: #277475; padding: 10px 0 6px;">${p.finalAmount.toFixed(3)} TND</td>
          </tr>
        </table>
      </div>

      <div style="background: #f9f9f9; border-radius: 8px; padding: 16px 20px; margin-bottom: 24px;">
        <h3 style="color: #277475; margin: 0 0 12px;">
          ${isLivraison ? 'Livraison' : 'Retrait en magasin'}
        </h3>
        ${isLivraison && p.deliveryAddress ? `<p style="margin: 4px 0;"><strong>Adresse :</strong> ${esc(p.deliveryAddress)}</p>` : ''}
        <p style="margin: 4px 0;"><strong>Date :</strong> ${esc(deliveryDateStr)}</p>
        ${p.deliveryTime ? `<p style="margin: 4px 0;"><strong>Heure :</strong> ${esc(p.deliveryTime)}</p>` : ''}
      </div>

      <div style="text-align: center; margin-bottom: 24px;">
        <a href="${p.secureUrl}"
           style="display: inline-block; background: #277475; color: white; padding: 14px 32px; text-decoration: none; border-radius: 25px; font-weight: bold; font-size: 15px;">
          Suivre ma commande
        </a>
      </div>
    </div>

    <div style="background: #f9f9f9; padding: 20px; text-align: center; font-size: 12px; color: #777; border-top: 1px solid #e0e0e0;">
      <strong>Boura - Fleuriste à Djerba Tunisie</strong><br>
      <a href="https://boura.tn" style="color: #277475;">boura.tn</a> &middot; contact@boura.tn &middot; +216 27 273 760
    </div>
  </div>
</body>
</html>`;
}

export function orderConfirmationText(p: OrderConfirmationPayload): string {
  const isLivraison = p.deliveryType === DeliveryType.LIVRAISON;
  const deliveryDateStr = new Date(p.deliveryDate).toLocaleDateString('fr-TN');
  const itemLines = p.items
    .map(i => `  - ${i.bouquetName} x${i.quantity} -> ${i.subtotal.toFixed(3)} TND`)
    .join('\n');

  return `Commande confirmée — ${p.orderNumber}

Bonjour ${p.customerName},

ARTICLES:
${itemLines}

Total articles : ${p.itemsAmount.toFixed(3)} TND
${isLivraison ? `Livraison : ${p.deliveryPrice.toFixed(3)} TND\n` : ''}${p.discountAmount > 0 ? `Remise : -${p.discountAmount.toFixed(3)} TND\n` : ''}Total : ${p.finalAmount.toFixed(3)} TND

${isLivraison ? 'LIVRAISON' : 'RETRAIT EN MAGASIN'}
${isLivraison && p.deliveryAddress ? `Adresse : ${p.deliveryAddress}\n` : ''}Date : ${deliveryDateStr}
${p.deliveryTime ? `Heure : ${p.deliveryTime}` : ''}

Suivre votre commande : ${p.secureUrl}

---
Boura · boura.tn · +216 27 273 760`.trim();
}
