import type { NestExpressApplication } from '@nestjs/platform-express';

/**
 * Express 5 ne lit plus `categories[]=a` comme un tableau : la clé garde ses
 * crochets et le filtre est ignoré. Le site et l'admin envoient cette forme.
 */
export function setQueryParser(app: NestExpressApplication): void {
  app.set('query parser', 'extended');
}
