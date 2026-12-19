import fs from 'node:fs';
import path from 'node:path';
import { collect } from './fetch.mjs';

const OWNER = 'vozdeclase-art';
const REPO = 'CDT';
const CORE = `https://api.github.com/repos/${OWNER}/${REPO}`;
const FILE = 'data/protests.json';
const ROOT = path.resolve(import.meta.dirname, '..');

let token = (process.env.GITHUB_TOKEN || '').trim();
if (!token) {
  const env = fs.readFileSync('/data/user/0/com.hermes247.app/files/home/.hermes/.env', 'utf8');
  const match = env.match(/^GITHUB_TOKEN=(.*)$/m);
  if (!match) {
    console.error('GITHUB_TOKEN no configurado');
    process.exit(1);
  }
  token = match[1].trim().replace(/^"+|"+$/g, '');
}

const headers = {
  Authorization: 'Bearer ' + token,
  Accept: 'application/vnd.github+json',
  'User-Agent': 'cdt-collector',
};

async function remoteSha() {
  const res = await fetch(`${CORE}/contents/${FILE}`, { headers });
  if (!res.ok) return null;
  const data = await res.json();
  return data.sha;
}

async function main() {
  const collected = await collect();
  if (!collected) {
    console.log('sin fuentes configuradas en sources.json; no se toca el dato');
    return;
  }

  const next = {
    updated_at: new Date().toISOString(),
    source: collected.source,
    items: collected.items,
  };
  const nextText = JSON.stringify(next, null, 2) + '\n';

  const localPath = path.join(ROOT, FILE);
  const local = fs.existsSync(localPath) ? fs.readFileSync(localPath, 'utf8') : null;
  if (local === nextText) {
    console.log('sin cambios');
    return;
  }

  const body = {
    message: `chore: datos de protestas (${new Date().toISOString().slice(0, 10)})`,
    content: Buffer.from(nextText).toString('base64'),
  };
  const sha = await remoteSha();
  if (sha) body.sha = sha;

  const res = await fetch(`${CORE}/contents/${FILE}`, {
    method: 'PUT',
    headers,
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    console.error('commit falló:', res.status, await res.text().catch(() => ''));
    process.exit(1);
  }

  fs.writeFileSync(localPath, nextText);
  console.log('publicadas', collected.items.length, 'filas desde', collected.source);
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
