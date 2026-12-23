import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export interface Schema {
  $ref?: string;
  type?: string;
  nullable?: boolean;
  enum?: unknown[];
  properties?: Record<string, Schema>;
  required?: string[];
  items?: Schema;
  allOf?: Schema[];
  anyOf?: Schema[];
  oneOf?: Schema[];
}

export interface Operation {
  responses: Record<string, { content?: { 'application/json'?: { schema: Schema } } }>;
}

export const document = JSON.parse(
  readFileSync(join(__dirname, '../../../../packages/api-types/openapi.json'), 'utf8'),
) as {
  paths: Record<string, Record<string, Operation>>;
  components: { schemas: Record<string, Schema> };
};

export const deref = (schema: Schema): Schema =>
  schema.$ref ? document.components.schemas[schema.$ref.split('/').pop()!] : schema;

export function responseSchema(operation: Operation): Schema | undefined {
  const success = Object.entries(operation.responses).find(([code]) => code.startsWith('2'));
  return success?.[1].content?.['application/json']?.schema;
}

/** Écarts entre une réponse réelle et sa description : manquant, en trop ou mal typé. */
export function mismatches(schema: Schema, value: unknown, at = '$'): string[] {
  const node = deref(schema);
  if (value === null) return node.nullable ? [] : [`${at} : null non prévu`];
  if (node.allOf) return node.allOf.flatMap((part) => mismatches(part, value, at));

  const choices = node.anyOf ?? node.oneOf;
  if (choices) {
    const attempts = choices.map((choice) => mismatches(choice, value, at));
    return attempts.some((errors) => errors.length === 0)
      ? []
      : [`${at} : aucune forme prévue`, ...attempts.flat()];
  }
  if (node.enum && !node.enum.includes(value)) return [`${at} : valeur hors liste ${JSON.stringify(value)}`];

  if (node.type === 'array') {
    if (!Array.isArray(value)) return [`${at} : liste attendue`];
    return value.flatMap((item, index) => mismatches(node.items!, item, `${at}[${index}]`));
  }
  if (node.type === 'object' || node.properties) {
    if (typeof value !== 'object' || Array.isArray(value)) return [`${at} : objet attendu`];
    const properties = node.properties ?? {};
    const record = value as Record<string, unknown>;
    return [
      ...(node.required ?? [])
        .filter((key) => !(key in record))
        .map((key) => `${at}.${key} : absent`),
      ...Object.entries(record).flatMap(([key, entry]) =>
        key in properties
          ? mismatches(properties[key], entry, `${at}.${key}`)
          : [`${at}.${key} : non décrit`],
      ),
    ];
  }
  const expected = node.type === 'integer' ? 'number' : node.type;
  return typeof value === expected ? [] : [`${at} : ${expected} attendu, ${typeof value} reçu`];
}
