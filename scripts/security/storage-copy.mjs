/**
 * Copie les photos de Supabase Storage vers un dossier, ou l'inverse.
 *
 *   node storage-copy.mjs download <dossier>
 *   node storage-copy.mjs upload <dossier>     (restauration : n'écrase rien)
 *
 * SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY dans l'environnement ; la clé n'est jamais affichée.
 */
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, extname, join, relative, sep } from 'node:path';

const BUCKETS = ['bouquets', 'categories', 'products'];
const TYPES = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.gif': 'image/gif' };
const PAGE = 100;

const [mode, folder] = process.argv.slice(2);
const url = process.env.SUPABASE_URL?.replace(/\/+$/, '');
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!['download', 'upload'].includes(mode) || !folder || !url || !key) {
  console.error('usage : storage-copy.mjs download|upload <dossier>, avec SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY');
  process.exit(1);
}

const encoded = (path) => path.split('/').map(encodeURIComponent).join('/');

async function request(path, options = {}) {
  return fetch(`${url}/storage/v1/${path}`, {
    ...options,
    headers: { authorization: `Bearer ${key}`, apikey: key, ...options.headers },
  });
}

async function ok(response, what) {
  if (!response.ok) throw new Error(`${what} : HTTP ${response.status}`);
  return response;
}

async function* list(bucket, prefix = '') {
  for (let offset = 0; ; offset += PAGE) {
    const response = await ok(await request(`object/list/${bucket}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ prefix, limit: PAGE, offset, sortBy: { column: 'name', order: 'asc' } }),
    }), `liste de ${bucket}`);
    const entries = await response.json();
    for (const { name, id } of entries) {
      // Le nom vient du serveur : il ne doit pas sortir du dossier de destination
      if (name === '..' || name === '.' || name.includes('/') || name.includes('\\')) {
        throw new Error(`nom de fichier refusé dans ${bucket}`);
      }
      const path = prefix ? `${prefix}/${name}` : name;
      if (id === null) yield* list(bucket, path);
      else yield path;
    }
    if (entries.length < PAGE) return;
  }
}

/** Un fichier en erreur n'empêche pas de copier les autres ; l'échec est rendu à la fin. */
async function download() {
  let failures = 0;
  const failed = (error) => {
    failures++;
    console.error(error.message);
  };
  for (const bucket of BUCKETS) {
    let count = 0;
    await mkdir(join(folder, bucket), { recursive: true });
    try {
      for await (const path of list(bucket)) {
        try {
          const response = await ok(await request(`object/${bucket}/${encoded(path)}`), `${bucket}/${path}`);
          const file = join(folder, bucket, ...path.split('/'));
          await mkdir(dirname(file), { recursive: true });
          await writeFile(file, Buffer.from(await response.arrayBuffer()));
          count++;
        } catch (error) {
          failed(error);
        }
      }
    } catch (error) {
      failed(error);
    }
    console.log(`${bucket} : ${count} fichier(s)`);
  }
  if (failures) throw new Error(`${failures} échec(s) : copie des photos incomplète`);
}

async function upload() {
  for (const bucket of BUCKETS) {
    const root = join(folder, bucket);
    const entries = await readdir(root, { recursive: true, withFileTypes: true }).catch(() => []);
    let sent = 0;
    let present = 0;
    for (const entry of entries.filter((e) => e.isFile())) {
      const file = join(entry.parentPath, entry.name);
      const path = relative(root, file).split(sep).join('/');
      const response = await request(`object/${bucket}/${encoded(path)}`, {
        method: 'POST',
        headers: { 'content-type': TYPES[extname(file).toLowerCase()] ?? 'application/octet-stream', 'x-upsert': 'false' },
        body: await readFile(file),
      });
      const text = response.ok ? '' : await response.text();
      if (response.status === 409 || /Duplicate|already exists/i.test(text)) present++;
      else if (!response.ok) throw new Error(`${bucket}/${path} : HTTP ${response.status}`);
      else sent++;
    }
    console.log(`${bucket} : ${sent} envoyé(s), ${present} déjà présent(s)`);
  }
}

await (mode === 'download' ? download() : upload()).catch((error) => {
  console.error(error.message);
  process.exit(1);
});
