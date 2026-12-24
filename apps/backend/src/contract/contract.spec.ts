import { PUBLIC_ROUTES } from '../auth/public-routes.fixture';
import { deref, document, mismatches, responseSchema, type Schema } from './openapi.fixture';

const INTERNAL_FIELDS = [
  'stockQuantity', 'stockAlertThreshold', 'maxStock', 'notes', 'discountNotes',
  'createdBy', 'createdById', 'statusHistory', 'passwordHash', 'tokenVersion',
];

/** Tous les noms de champs qu'un schéma peut renvoyer, à toute profondeur. */
function fields(schema: Schema, seen = new Set<Schema>()): string[] {
  const node = deref(schema);
  if (seen.has(node)) return [];
  seen.add(node);
  const children = [...(node.allOf ?? []), ...(node.anyOf ?? []), ...(node.oneOf ?? [])];
  if (node.items) children.push(node.items);
  return [
    ...Object.keys(node.properties ?? {}),
    ...Object.values(node.properties ?? {}).flatMap((child) => fields(child, seen)),
    ...children.flatMap((child) => fields(child, seen)),
  ];
}

const operations = Object.entries(document.paths).flatMap(([path, methods]) =>
  Object.entries(methods).map(([method, operation]) => ({
    // `GET /bouquets/:id`, comme dans la liste des routes publiques
    name: `${method.toUpperCase()} ${path.replace(/^\/api/, '').replace(/\{(\w+)\}/g, ':$1')}`,
    operation,
  })),
);

describe('Contrat publié de l’API', () => {
  it('décrit la réponse de chaque route qui en a une', () => {
    const sansReponse = operations
      .filter(({ operation }) => !responseSchema(operation))
      .map(({ name }) => name)
      .sort();
    expect(sansReponse).toEqual([
      'DELETE /admin/slots/closures/:date',
      'DELETE /delivery-zones/:id',
      'DELETE /media/:bucket/:path',
      'PATCH /admin/notifications/:id/read',
      'PATCH /admin/notifications/read-all',
      'POST /admin/jobs/:id/retry',
      'POST /admin/orders/:orderId/refunds/close',
      'POST /orders/number/:orderNumber/transfer',
    ]);
  });

  it('ne promet aucun champ interne sur une route publique', () => {
    const publiques = operations.filter(({ name }) => PUBLIC_ROUTES.includes(name));
    expect(publiques).toHaveLength(PUBLIC_ROUTES.length);

    const fuites = publiques.flatMap(({ name, operation }) => {
      const schema = responseSchema(operation);
      if (!schema) return [];
      return fields(schema)
        .filter((field) => INTERNAL_FIELDS.includes(field))
        // Droit d'accès (RGPD) : le titulaire reçoit tout ce qui le concerne
        .filter((field) => !(name === 'POST /gdpr/export' && field === 'notes'))
        .map((field) => `${name} → ${field}`);
    });
    expect(fuites).toEqual([]);
  });

  it('ne publie jamais l’empreinte d’un mot de passe ni la version des jetons', () => {
    const tous = Object.values(document.components.schemas).flatMap((schema) =>
      Object.keys(schema.properties ?? {}),
    );
    expect(tous).not.toContain('passwordHash');
    expect(tous).not.toContain('tokenVersion');
  });

  it('signale un champ absent, en trop ou mal typé', () => {
    const schema: Schema = {
      type: 'object',
      properties: { id: { type: 'string' }, total: { type: 'number' } },
      required: ['id', 'total'],
    };
    expect(mismatches(schema, { total: '25.00', secret: 1 })).toEqual([
      '$.id : absent',
      '$.total : number attendu, string reçu',
      '$.secret : non décrit',
    ]);
  });
});
