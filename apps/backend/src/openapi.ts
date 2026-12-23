import 'reflect-metadata';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';

/**
 * Deux classes de même nom n'ont qu'un schéma : la seconde écrase la première, et le
 * contrat devient faux sans aucune erreur.
 */
function assertUniqueNames(root: string) {
  const names = readdirSync(root, { recursive: true, encoding: 'utf8' })
    .filter((file) => file.endsWith('.dto.js'))
    .flatMap((file) =>
      [...readFileSync(join(root, file), 'utf8').matchAll(/^class (\w+)/gm)].map((match) => match[1]),
    );
  const duplicates = names.filter((name, index) => names.indexOf(name) !== index);
  if (duplicates.length) throw new Error(`Classes DTO homonymes : ${duplicates.join(', ')}`);
}

/**
 * Écrit la description de l'API dans `packages/api-types`. En mode `preview`,
 * aucun service n'est instancié : ni base, ni port ouvert. À lancer
 * après compilation, le module Swagger complétant les types à ce moment-là.
 */
async function generate() {
  const app = await NestFactory.create(AppModule, { preview: true, logger: ['error'] });
  app.setGlobalPrefix('api');
  assertUniqueNames(resolve(__dirname));
  const document = SwaggerModule.createDocument(
    app,
    new DocumentBuilder().setTitle('API Boura').addCookieAuth('__Host-boura_session').build(),
  );
  writeFileSync(
    resolve(__dirname, '../../../packages/api-types/openapi.json'),
    // Un objet imbriqué et facultatif sort en `type: object` + `allOf` : le premier
    // ferait générer un objet vide en TypeScript, seul le renvoi compte.
    JSON.stringify(
      document,
      (_key, value: unknown) => {
        const node = value as { type?: unknown; allOf?: unknown } | null;
        if (node?.type === 'object' && node.allOf) delete node.type;
        return value;
      },
      2,
    ) + '\n',
  );
  await app.close();
  process.exit(0);
}

generate().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
