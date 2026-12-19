import fs from 'node:fs';

const OWNER = 'vozdeclase-art';
const REPO = 'CDT';
const FILE = process.argv[2] || 'data/protests.json';
const CORE = `https://api.github.com/repos/${OWNER}/${REPO}`;

const env = fs.readFileSync('/data/user/0/com.hermes247.app/files/home/.hermes/.env', 'utf8');
const m = env.match(/^GITHUB_TOKEN=(.*)$/m);
if (!m) {
  console.error('GITHUB_TOKEN no configurado');
  process.exit(1);
}
const token = m[1].trim().replace(/^"+|"+$/g, '');

const headers = {
  Authorization: 'Bearer ' + token,
  Accept: 'application/vnd.github+json',
  'User-Agent': 'cdt-collector',
};

const local = '/data/user/0/com.hermes247.app/files/home/CDT/' + FILE;
if (!fs.existsSync(local)) {
  console.error('no existe', local);
  process.exit(1);
}

const current = await fetch(`${CORE}/contents/${FILE}`, { headers });
const body = {
  message: `chore: actualizar ${FILE}`,
  content: fs.readFileSync(local).toString('base64'),
};
if (current.ok) body.sha = (await current.json()).sha;

const res = await fetch(`${CORE}/contents/${FILE}`, {
  method: 'PUT',
  headers,
  body: JSON.stringify(body),
});

if (!res.ok) {
  console.error('commit falló:', res.status, await res.text().catch(() => ''));
  process.exit(1);
}

const data = JSON.parse(fs.readFileSync(local, 'utf8'));
console.log('publicadas', Array.isArray(data.items) ? data.items.length : 0, 'filas');
