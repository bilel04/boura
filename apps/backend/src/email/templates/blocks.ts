import { esc } from './esc';
import { money } from './format';
import { gap, SANS, SERIF, sheetRow } from './layout';

/** Les blocs de la maquette. Tout texte reçu est échappé ici. */

const BODY = `margin:0;${SANS}`;
const TITLE = `margin:0;${SERIF}`;
const TITLE_END = 'line-height:1.3;font-weight:normal;color:#1d5c5a;font-variant-numeric:lining-nums;';
const TABLE = '<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">';

const title = (text: string, size: number, extra = '') =>
  `<h2 class="ti" style="${TITLE};font-size:${size}px;${TITLE_END}${extra}">${text}</h2>`;
const text = (content: string, extra = '', size = 16) =>
  `<p class="tx" style="${BODY};font-size:${size}px;line-height:1.55;color:#22302e;${extra}">${content}</p>`;
const label = (content: string) =>
  `<p class="mu" style="${BODY};font-size:13px;line-height:1.55;color:#55635f;line-height:1.4;">${content}</p>`;
const value = (content: string, extra = '', size = 16) =>
  `<p class="tx" style="${BODY};font-size:${size}px;line-height:1.55;color:#22302e;line-height:1.4;word-break:break-word;${extra}">${content}</p>`;

/** Une valeur saisie sur plusieurs lignes, comme une adresse. */
export const multiline = (content: string) => esc(content.trim()).replace(/\r?\n/g, '<br>');

export const greeting = (name: string | null, ...paragraphs: string[]) => sheetRow(
  `${text(name ? `Bonjour ${esc(name)},` : 'Bonjour,', 'margin-bottom:6px;', 15)}${paragraphs.map((content, index) => text(content, index ? 'margin-top:10px;' : '', 15)).join('')}`,
  '28px 32px 24px',
);
export interface Step {
  key: 'recue' | 'confirmee' | 'preparation' | 'en-route' | 'remise';
  label: string;
}

export const orderSteps = (delivery: boolean): Step[] => [
  { key: 'recue', label: 'Reçue' },
  { key: 'confirmee', label: 'Confirmée' },
  { key: 'preparation', label: 'En préparation' },
  ...(delivery ? [{ key: 'en-route', label: 'En route' } as const] : []),
  { key: 'remise', label: 'Remise' },
];

/** La frise à l'étape atteinte : les précédentes sont faites, les suivantes à venir. */
export function progress(delivery: boolean, imagesUrl: string, current: Step['key'] = 'recue'): string {
  const steps = orderSteps(delivery);
  const reached = steps.findIndex((step) => step.key === current);
  const line = (done: boolean) => `<td valign="middle" style="font-size:0;line-height:2px;">${TABLE}<tr><td class="${done ? 'l1' : 'l0'}" height="2" bgcolor="${done ? '#267673' : '#d5e0dc'}" style="background-color:${done ? '#267673' : '#d5e0dc'};font-size:0;line-height:2px;">&nbsp;</td></tr></table></td>`;
  const blank = '<td valign="middle" style="font-size:0;line-height:2px;">&nbsp;</td>';
  const cells = steps.map((step, index) => {
    const active = index === reached;
    const state = active ? 'active' : index < reached ? 'faite' : 'a-venir';
    const icon = `<td width="48" align="center"><img src="${esc(imagesUrl)}/etape-${step.key}-${state}.png" width="48" height="48" alt="" style="display:block;border:0;width:48px;height:48px;"></td>`;
    const caption = step.key === 'preparation' ? 'En prépa&shy;ration' : step.label;
    return `<td valign="top">${TABLE}<tr>${index === 0 ? blank : line(index <= reached)}${icon}${index === steps.length - 1 ? blank : line(index < reached)}</tr></table>
<p class="${active ? 'on' : 'mu'}" style="${BODY};font-size:12px;line-height:1.55;color:${active ? '#1d5c5a' : '#55635f'};margin:6px 0 0;padding:0 1px;text-align:center;line-height:1.3;font-weight:${active ? 600 : 400};">${caption}</p></td>`;
  });
  return sheetRow(
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="table-layout:fixed;"><tr>${cells.join('')}</tr></table>`,
    '0px 32px 30px',
    'pf',
  );
}

export const separator = (imagesUrl: string) => sheetRow(
  `<img src="${esc(imagesUrl)}/brin.png" width="120" height="28" alt="" style="display:block;border:0;width:120px;height:28px;margin:0 auto;">`,
  '0px 32px 20px',
);

export interface ItemLine {
  name: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
  image?: string;
}

export interface Amounts {
  subtotal: number;
  delivery: number;
  discount: number;
  total: number;
  paid: number;
  due: number;
}

/** « Acompte reçu » tant qu'il reste à payer. */
export const paidLabel = ({ due }: Pick<Amounts, 'due'>) => (due > 0 ? 'Acompte reçu' : 'Déjà réglé');

/** Recadrée dans son arche. Outlook ignore le recadrage : sans hauteur, il garde les proportions. */
function photo(url: string): string {
  const src = esc(url);
  return `<!--[if mso]><img src="${src}" width="64" alt="" style="display:block;border:0;width:64px;"><![endif]--><!--[if !mso]><!--><img src="${src}" width="64" height="76" alt="" style="display:block;border:0;width:64px;height:76px;object-fit:cover;border-radius:32px 32px 8px 8px;background-color:#e3eeea;"><!--<![endif]-->`;
}

function itemRow(item: ItemLine, withImages: boolean): string {
  const cell = 'padding:14px 0;border-bottom:1px solid #e9e2d8;';
  const image = item.image
    ? `<td class="li" width="64" valign="middle" style="padding:14px 16px 14px 0;border-bottom:1px solid #e9e2d8;">${photo(item.image)}</td>\n`
    : '';
  // Sans photo parmi des lignes qui en ont, le nom prend les deux colonnes
  const span = withImages && !item.image ? ' colspan="2"' : '';
  return `<tr>${image}<td class="li"${span} valign="middle" style="${cell}">${text(esc(item.name), 'line-height:1.35;word-break:break-word;', 17)}<p class="mu" style="${BODY};font-size:14px;line-height:1.55;color:#55635f;margin:3px 0 0;">${item.quantity} × ${money(item.unitPrice)}</p></td>
<td class="li" align="right" valign="middle" style="padding:14px 0 14px 10px;white-space:nowrap;border-bottom:1px solid #e9e2d8;">${text(money(item.subtotal))}</td></tr>`;
}

const amountRow = (name: string, amount: string) =>
  `<tr><td style="padding:9px 0 0;"><p class="mu" style="${BODY};font-size:15px;line-height:1.55;color:#55635f;">${name}</p></td><td align="right" style="padding:9px 0 0;white-space:nowrap;"><p class="tx" style="${BODY};font-size:15px;line-height:1.55;color:#22302e;">${amount}</p></td></tr>`;

export function basket(items: ItemLine[], amounts: Amounts): string {
  const withImages = items.some((item) => item.image);
  const totals = [
    amountRow('Sous-total', money(amounts.subtotal)),
    amounts.delivery > 0 && amountRow('Livraison', money(amounts.delivery)),
    amounts.discount > 0 && amountRow('Remise', `−&nbsp;${money(amounts.discount)}`),
  ].filter(Boolean).join('\n');
  const paid = amounts.paid > 0
    ? `\n${TABLE}${amountRow(paidLabel(amounts), `−&nbsp;${money(amounts.paid)}`)}${amounts.due > 0 ? amountRow('Reste à payer', money(amounts.due)) : ''}</table>`
    : '';
  return sheetRow(
    `${title('Votre commande', 24, 'margin-bottom:6px;')}${items.length ? `${TABLE}
${items.map((item) => itemRow(item, withImages)).join('\n')}
</table>` : ''}
${gap(6)}${TABLE}${totals}</table>${gap(18)}${TABLE}<tr><td class="pale" bgcolor="#e9f2ef" style="background-color:#e9f2ef;border-radius:14px 0 0 14px;padding:14px 0 14px 20px;">${title('Total', 19)}</td><td class="pale" align="right" bgcolor="#e9f2ef" style="background-color:#e9f2ef;border-radius:0 14px 14px 0;padding:14px 20px 14px 0;white-space:nowrap;">${title(money(amounts.total), 24)}</td></tr></table>${paid}`,
    '0px 32px 28px',
  );
}

const card = (content: string, tone: 'ivory' | 'pale', padding: string) => sheetRow(
  `${TABLE}<tr><td class="${tone} pin" bgcolor="${tone === 'ivory' ? '#f7f2ec' : '#e9f2ef'}" style="background-color:${tone === 'ivory' ? '#f7f2ec' : '#e9f2ef'};border-radius:18px;padding:24px;">
${content}
</td></tr></table>`,
  padding,
);

/** Un encadré de libellés et valeurs ; les valeurs sont échappées. */
export const panel = (heading: string, entries: { name: string; content: string }[]) =>
  card(`${title(heading, 22)}${coordinates(entries)}`, 'ivory', '0px 32px 28px');

/** Un texte saisi par quelqu'un, sur ses lignes. */
export const quote = (heading: string, content: string) => sheetRow(
  `${title(heading, 22, 'margin-bottom:8px;')}${text(multiline(content), 'word-break:break-word;')}`,
  '0px 32px 28px',
);

export interface Appointment {
  heading: 'Livraison' | 'Retrait en boutique';
  day: { weekday: string; number: string; monthYear: string };
  /** Libellé et valeur, déjà en HTML pour les valeurs sur plusieurs lignes. */
  details: [string, string][];
}

/** La date dans son arche, puis le créneau et le lieu. */
export function appointment({ heading, day, details }: Appointment): string {
  const arch = `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="104"><tr><td align="center" bgcolor="#1f5440" style="background-color:#1f5440;border-radius:52px 52px 10px 10px;padding:30px 6px 18px;"><p style="${BODY};font-size:14px;line-height:1.55;color:#fffaf3;line-height:1.2;">${day.weekday}</p><p style="margin:2px 0;${SERIF};font-size:42px;line-height:1.1;color:#fffaf3;font-variant-numeric:lining-nums;">${day.number}</p><p style="${BODY};font-size:13px;line-height:1.55;color:#fffaf3;line-height:1.3;">${day.monthYear}</p></td></tr></table>`;
  const rows = details
    .map(([name, content], index) => `<tr><td style="padding:${index ? 12 : 8}px 0 0;">${label(name)}${value(content)}</td></tr>`)
    .join('\n');
  return card(
    `${TABLE}<tr><td width="112" valign="top">${arch}</td><td valign="top" style="padding-left:16px;">${title(heading, 22)}${TABLE}${rows}</table></td></tr></table>`,
    'ivory',
    '0px 32px 16px',
  );
}

export type PaymentIcon = 'especes' | 'boutique' | 'virement' | 'mandat';

const amountDue = (name: string, amount: number) =>
  `${gap(12)}${label(name)}${title(money(amount), 28, 'margin-top:2px;')}`;

export const sentence = (content: string) => text(content, 'margin-top:8px;');

/** Les coordonnées à recopier, sur fond blanc. */
export const coordinates = (entries: { name: string; content: string; size?: number }[]) =>
  `${gap(16)}${TABLE}<tr><td class="sheet" bgcolor="#ffffff" style="background-color:#ffffff;border-radius:12px;padding:6px 14px 18px;">${TABLE}${entries
    .map(({ name, content, size }) => `<tr><td style="padding:12px 0 0;">${label(name)}${value(esc(content), 'font-weight:600;', size)}</td></tr>`)
    .join('')}</table></td></tr></table>`;

export const CANCELLATION = 'Sans paiement avant cette date, la commande sera annulée.';

export const deadlineBox = (name: string, deadline: string, consequence: string = CANCELLATION) =>
  `${gap(12)}${TABLE}<tr><td class="sheet" bgcolor="#ffffff" style="background-color:#ffffff;border-left:4px solid #b88c17;border-radius:4px 12px 12px 4px;padding:14px 18px;">${label(name)}${title(esc(deadline), 20, 'margin-top:2px;')}${sentence(consequence)}</td></tr></table>`;

export function paymentBlock(p: {
  icon: PaymentIcon;
  heading: string;
  amountName: string;
  amount: number;
  details: string;
  imagesUrl: string;
}): string {
  return card(
    `${TABLE}<tr><td width="58" valign="middle"><img src="${esc(p.imagesUrl)}/paiement-${p.icon}.png" width="44" height="44" alt="" style="display:block;border:0;width:44px;height:44px;"></td><td valign="middle">${title(p.heading, 22)}</td></tr></table>
${amountDue(p.amountName, p.amount)}${p.details}`,
    'pale',
    '0px 32px 28px',
  );
}

/** Le seul bouton, avec sa version VML pour Outlook. `url` arrive brute. */
export function button(url: string, caption: string): string {
  const href = esc(url);
  return sheetRow(
    `${TABLE}<tr><td align="center">
<!--[if mso]><v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" xmlns:w="urn:schemas-microsoft-com:office:word" href="${href}" style="height:48px;v-text-anchor:middle;width:240px;" arcsize="50%" stroke="f" fillcolor="#267673"><w:anchorlock/><center style="color:#ffffff;font-family:Arial,sans-serif;font-size:15px;font-weight:bold;">${caption}</center></v:roundrect><![endif]-->
<!--[if !mso]><!--><a class="btn" href="${href}" style="display:inline-block;width:240px;max-width:100%;line-height:48px;border-radius:24px;background-color:#267673;color:#ffffff;${SANS};font-size:15px;font-weight:600;text-align:center;text-decoration:none;">${caption}</a><!--<![endif]-->
</td></tr></table>`,
    '0px 32px 32px',
  );
}

export interface Card {
  label: string;
  value: string;
  /** La ligne sous la valeur, en gras. */
  sub?: string;
  /** Le texte d'un message, sous son sujet. */
  body?: string;
  rows?: { name: string; content: string; strong?: boolean; href?: string }[];
}

/** La carte des messages : l'essentiel sur fond rose, puis le détail ligne à ligne. Tout est échappé ici. */
export function statusCard({ label: name, value: main, sub, body, rows = [] }: Card): string {
  const top = [
    `<p class="mu" style="${BODY};font-size:13px;line-height:1.4;color:#6e5a5e;">${esc(name)}</p>`,
    `<p class="ti" style="${TITLE};font-size:${body ? 21 : 24}px;line-height:1.3;color:#1f5440;margin-top:4px;word-break:break-word;font-variant-numeric:lining-nums;">${esc(main)}</p>`,
    sub ? text(esc(sub), 'margin-top:4px;font-weight:600;', 16) : '',
    body ? text(multiline(body), 'margin-top:8px;word-break:break-word;', 16) : '',
  ].join('');
  const lines = rows.map((row) => {
    const content = row.href
      ? `<a class="on" href="${esc(row.href)}" style="color:#267673;text-decoration:underline;">${esc(row.content)}</a>`
      : multiline(row.content);
    return `<tr><td class="li mu" width="88" valign="top" style="border-top:1px solid #e7e0e2;padding:13px 0 13px 20px;${SANS};font-size:14px;line-height:1.4;color:#5c6a66;">${row.name}</td><td class="li" valign="top" style="border-top:1px solid #e7e0e2;padding:13px 20px 13px 0;">${value(content, row.strong ? 'font-weight:600;' : '', 14)}</td></tr>`;
  });
  return sheetRow(
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" class="li" style="border:1px solid #e7e0e2;border-radius:16px;border-collapse:separate;">
<tr><td class="rose" colspan="2" bgcolor="#fcf0f2" style="background-color:#fcf0f2;border-radius:${lines.length ? '15px 15px 0 0' : '15px'};padding:16px 20px 20px;">${top}</td></tr>
${lines.join('\n')}
</table>`,
    '0px 32px 20px',
  );
}

/**
 * La frise des messages d'étape : des pastilles sur ordinateur, une barre sur
 * téléphone. Sans media query, seules les pastilles se voient.
 */
export function stepTracker(delivery: boolean, current: Step['key']): string {
  const steps = orderSteps(delivery);
  const reached = steps.findIndex((step) => step.key === current);
  const circles = steps.map((step, index) => {
    const active = index === reached;
    // La dernière étape atteinte est faite
    const done = index < reached || (active && index === steps.length - 1);
    const upcoming = index > reached;
    const dot = `<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center"><tr><td style="border:2px solid ${active ? '#b88c3a' : 'transparent'};border-radius:50%;padding:2px;"><div class="${upcoming ? 'l0' : 'l1'}" style="width:26px;height:26px;line-height:26px;border-radius:13px;background-color:${upcoming ? '#e5eeeb' : '#267673'};color:${upcoming ? '#5c6a66' : '#ffffff'};${SANS};font-size:13px;text-align:center;">${done ? '&#10003;' : index + 1}</div></td></tr></table>`;
    return `<td valign="top" align="center">${dot}<p class="${active ? 'tx' : 'mu'}" style="${BODY};font-size:12px;line-height:1.3;color:${active ? '#22302e' : '#5c6a66'};margin-top:6px;font-weight:${active ? 600 : 400};">${step.label}</p></td>`;
  });
  const segments = steps.map((step, index) => {
    const done = index <= reached;
    return `<td${index ? ' style="padding-left:4px;"' : ''}><div class="${done ? 'l1' : 'l0'}" style="height:6px;line-height:6px;font-size:0;border-radius:3px;background-color:${done ? '#267673' : '#dfe9e6'};">&nbsp;</div></td>`;
  });
  return sheetRow(
    `<table class="dk" role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="table-layout:fixed;"><tr>${circles.join('')}</tr></table>
<!--[if !mso]><!--><div class="mb" style="display:none;max-height:0;overflow:hidden;">
<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="table-layout:fixed;"><tr>${segments.join('')}</tr></table>
<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%"><tr><td style="padding-top:8px;">${value(steps[reached].label, 'font-weight:600;', 13)}</td><td align="right" style="padding-top:8px;"><p class="mu" style="${BODY};font-size:13px;line-height:1.4;color:#5c6a66;">Étape ${reached + 1} sur ${steps.length}</p></td></tr></table>
</div><!--<![endif]-->`,
    '0px 32px 20px',
  );
}

/** Une précision discrète sous le bouton. */
export const note = (content: string) => sheetRow(
  `<p class="mu" style="${BODY};font-size:13px;line-height:1.55;color:#5c6a66;text-align:center;margin-top:-8px;">${esc(content)}</p>`,
  '0px 32px 28px',
);

export const closingLine = (content: string) => sheetRow(
  text(esc(content), 'text-align:center;margin-top:-8px;', 15),
  '0px 32px 28px',
);
