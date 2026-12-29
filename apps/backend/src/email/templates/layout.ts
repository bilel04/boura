import { esc } from './esc';

/**
 * Le socle des e-mails à la charte : en-tête au bouquet, lignes de contenu, pied de page.
 * Repris de la maquette : tableaux et styles en ligne pour Outlook, classes pour le mode sombre.
 */

export const SERIF = "font-family:'Playfair Display',Georgia,serif";
export const SANS = "font-family:'Jost',Arial,sans-serif";

export const FOOTER = {
  name: 'Boura, fleuriste à Djerba',
  question: 'Une question sur votre commande ?',
  site: 'https://boura.tn',
} as const;

/** Le téléphone et l'adresse viennent des réglages de la boutique. */
export interface Contact {
  phone: string;
  email: string;
}

/** Une ligne blanche du corps ; `padding` règle l'espace autour. */
export const sheetRow = (content: string, padding: string, classes = 'pad') =>
  `<tr><td class="sheet ${classes}" bgcolor="#ffffff" style="background-color:#ffffff;padding:${padding};">
${content}
</td></tr>`;

export const gap = (height: number) => `<div style="font-size:0;line-height:${height}px;height:${height}px;">&nbsp;</div>`;

const STYLE = `:root{color-scheme:light dark}
@media only screen and (max-width:600px){.wrap{padding:24px!important}.pad{padding-left:20px!important;padding-right:20px!important}.pf{padding-left:6px!important;padding-right:6px!important}.pin{padding:18px 14px!important}.hp{padding-left:20px!important;padding-right:20px!important}.h1{font-size:23px!important}.hl{padding:22px 0 22px 20px!important}.hr{width:96px!important}.btn{width:100%!important}.dk{display:none!important}.mb{display:block!important;max-height:none!important;overflow:visible!important}.pill{padding:5px 10px!important}.pt{font-size:12px!important}}
@media (prefers-color-scheme:dark){.bg{background-color:#101817!important}.sheet{background-color:#1a2423!important}.ivory{background-color:#243130!important}.pale{background-color:#213735!important}.rose{background-color:#2f2a2c!important}.tx{color:#eef2f0!important}.mu{color:#b3c2be!important}.ti{color:#a9ddd5!important}.on{color:#a9ddd5!important}.li{border-color:#354442!important}.l0{background-color:#3b4b49!important}.l1{background-color:#5fb3aa!important}}
[data-ogsc] .bg{background-color:#101817!important}[data-ogsc] .sheet{background-color:#1a2423!important}[data-ogsc] .ivory{background-color:#243130!important}[data-ogsc] .pale{background-color:#213735!important}[data-ogsc] .rose{background-color:#2f2a2c!important}[data-ogsc] .tx{color:#eef2f0!important}[data-ogsc] .mu{color:#b3c2be!important}[data-ogsc] .ti{color:#a9ddd5!important}[data-ogsc] .on{color:#a9ddd5!important}[data-ogsc] .li{border-color:#354442!important}[data-ogsc] .l0{background-color:#3b4b49!important}[data-ogsc] .l1{background-color:#5fb3aa!important}`;

const footerLine = (content: string, size: number, top: number, color = '#fffaf3') =>
  `<p style="margin:0;${SANS};font-size:${size}px;line-height:1.55;color:${color};margin-top:${top}px;">${content}</p>`;

const footerLink = (href: string, label: string, size: number) =>
  `<a href="${href}" style="color:#fffaf3;text-decoration:underline;font-size:${size}px;">${label}</a>`;

export interface LayoutOptions {
  /** Texte simple : échappé ici. */
  title: string;
  preheader: string;
  /** Absents des e-mails qui ne portent pas sur une commande. */
  orderNumber?: string;
  /** Sous le titre, à la place du numéro de commande. */
  subtitle?: string;
  status?: string;
  imagesUrl: string;
  contact: Contact;
  /** `null` : pas de question, pour un e-mail adressé à la boutique. */
  question?: string | null;
  /** Lignes du corps, déjà en HTML. */
  rows: string[];
}

export function layout({ title, preheader, orderNumber, subtitle, status, imagesUrl, contact, question = FOOTER.question, rows }: LayoutOptions): string {
  const images = esc(imagesUrl);
  const phone = esc(contact.phone);
  const email = esc(contact.email);
  return `<!DOCTYPE html>
<html lang="fr" xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
<meta name="format-detection" content="telephone=no,date=no,address=no,email=no">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<title>${esc(title)}</title>
<!--[if mso]><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml><style>h1,h2{font-family:Georgia,serif!important}p,a{font-family:Arial,sans-serif!important}</style><![endif]-->
<!--[if !mso]><!--><link href="https://fonts.googleapis.com/css2?family=Jost:wght@400;600&amp;family=Playfair+Display&amp;display=swap" rel="stylesheet"><!--<![endif]-->
<style>
${STYLE}
</style>
</head>
<body class="bg" style="margin:0;padding:0;background-color:#f7f2ec;">
<div style="display:none;max-height:0;overflow:hidden;mso-hide:all;">${esc(preheader)}</div>
<table role="presentation" cellpadding="0" cellspacing="0" border="0" class="bg" width="100%" bgcolor="#f7f2ec" style="background-color:#f7f2ec;"><tr><td class="wrap" align="center" style="padding:24px 12px;">
<!--[if mso]><table role="presentation" cellpadding="0" cellspacing="0" border="0" width="600"><tr><td><![endif]-->
<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="max-width:600px;">
<tr><td bgcolor="#1f5440" style="background-color:#1f5440;border-radius:22px 22px 0 0;">
<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%"><tr><td class="hl" align="left" valign="middle" style="padding:32px 0 32px 32px;">
<img src="${images}/logo.png" width="105" height="57" alt="Boura" style="display:block;border:0;width:105px;height:57px;color:#fffaf3;font-family:Georgia,serif;font-size:36px;font-style:italic;">
<h1 class="h1" style="margin:18px 0 0;${SERIF};font-size:28px;line-height:1.22;font-weight:normal;color:#fffaf3;">${esc(title)}</h1>
${orderNumber ? `<p style="margin:0;${SANS};font-size:14px;line-height:1.55;color:#fffaf3;margin-top:8px;">Commande <strong style="white-space:nowrap;">${esc(orderNumber)}</strong></p>` : ''}
${subtitle ? `<p style="margin:0;${SANS};font-size:14px;line-height:1.55;color:#fffaf3;margin-top:8px;">${esc(subtitle)}</p>` : ''}
${status ? `${gap(14)}
<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td class="pill" bgcolor="#fffaf3" style="background-color:#fffaf3;border-radius:16px;padding:6px 18px;"><p class="pt" style="margin:0;${SANS};font-size:14px;line-height:1.4;font-weight:600;color:#1d5c5a;">${esc(status)}</p></td></tr></table>` : ''}
</td><td class="hr" width="140" align="right" valign="bottom" style="font-size:0;line-height:0;"><img src="${images}/bouquet-entete.png" width="140" alt="" style="display:block;border:0;width:100%;max-width:140px;height:auto;"></td></tr></table>
</td></tr>
${rows.filter(Boolean).join('\n')}
<tr><td class="hp" align="center" bgcolor="#1f5440" style="background-color:#1f5440;border-radius:0 0 22px 22px;padding:24px 32px 26px;">
<p style="margin:0;${SERIF};font-size:17px;line-height:1.3;color:#fffaf3;">${FOOTER.name}</p>
${question ? footerLine(`${esc(question)} <span style="white-space:nowrap;">Écrivez-nous</span> ou <span style="white-space:nowrap;">appelez-nous.</span>`, 13, 6) : ''}
${footerLine(`${footerLink(`tel:${phone.replace(/ /g, '')}`, phone, 13)} &nbsp;&nbsp; ${footerLink(`mailto:${email}`, email, 13)}`, 13, 6)}
${footerLine(footerLink(FOOTER.site, 'Visiter notre site', 13), 13, 4)}
</td></tr>
</table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr></table>
</body>
</html>`;
}

export const footerText = ({ phone, email }: Contact, question: string | null = FOOTER.question) => [
  '--',
  FOOTER.name,
  ...(question ? [`${question} Écrivez-nous ou appelez-nous.`] : []),
  `${phone} · ${email}`,
  FOOTER.site,
];
