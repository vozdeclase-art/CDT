const ROWS = document.getElementById('rows');
const EMPTY = document.getElementById('empty');
const Q = document.getElementById('q');
const UPDATED = document.getElementById('updated');
const SOURCE = document.getElementById('source');
const STATUS = document.getElementById('status');

let items = [];

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[c]));

const haystack = (it) => [
  it.time, it.place, it.reason, Array.isArray(it.organizers) ? it.organizers.join(' ') : it.organizers,
].join(' ').toLowerCase();

function render() {
  const q = Q.value.trim().toLowerCase();
  const filtered = q ? items.filter((it) => haystack(it).includes(q)) : items;

  ROWS.replaceChildren();

  if (filtered.length === 0) {
    EMPTY.hidden = false;
    EMPTY.textContent = items.length === 0
      ? 'No hay protestas cargadas para hoy todavía.'
      : 'Ninguna coincidencia con esa búsqueda.';
    return;
  }

  EMPTY.hidden = true;

  for (const it of filtered) {
    const tr = document.createElement('tr');
    const organizers = Array.isArray(it.organizers)
      ? it.organizers.filter(Boolean).join(' · ')
      : (it.organizers || '—');

    for (const [value, cls] of [[it.time || '—', 'time'], [it.place || '—', ''], [it.reason || '—', ''], [organizers || '—', '']]) {
      const td = document.createElement('td');
      if (cls) td.className = cls;
      td.textContent = value;
      tr.appendChild(td);
    }
    ROWS.appendChild(tr);
  }
}

async function load() {
  try {
    const res = await fetch('data/protests.json', { cache: 'no-store' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    items = Array.isArray(data.items) ? data.items : [];
    UPDATED.textContent = data.updated_at
      ? 'Última actualización: ' + new Date(data.updated_at).toLocaleString('es-AR')
      : 'Sin actualizar';
    SOURCE.textContent = data.source || '—';
    STATUS.className = '';
    STATUS.textContent = items.length ? `· ${items.length} protestas` : '· sin datos';
  } catch (err) {
    STATUS.className = 'error';
    STATUS.textContent = '· no se pudieron cargar los datos';
    console.error(err);
  }
  render();
}

Q.addEventListener('input', render);
load();
setInterval(load, 5 * 60 * 1000);
