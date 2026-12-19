const ROWS = document.getElementById('rows');
const EMPTY = document.getElementById('empty');
const Q = document.getElementById('q');
const UPDATED = document.getElementById('updated');
const SOURCE = document.getElementById('source');
const STATUS = document.getElementById('status');

let items = [];

const haystack = (it) => [
  it.time, it.place, it.reason,
  Array.isArray(it.organizers) ? it.organizers.join(' ') : it.organizers,
].join(' ').toLowerCase();

function render() {
  const q = Q.value.trim().toLowerCase();
  const filtered = q ? items.filter((it) => haystack(it).includes(q)) : items;

  ROWS.replaceChildren();

  if (filtered.length === 0) {
    EMPTY.hidden = false;
    EMPTY.textContent = items.length === 0
      ? 'No hay protestas cargadas todavía.'
      : 'Ninguna coincidencia con esa búsqueda.';
    return;
  }

  EMPTY.hidden = true;

  for (const it of filtered) {
    const tr = document.createElement('tr');
    const organizers = Array.isArray(it.organizers)
      ? it.organizers.filter(Boolean).join(' · ')
      : (it.organizers || '—');

    const cells = [it.time || '—', it.place || '—', it.reason || '—', organizers, ''];

    cells.forEach((value, i) => {
      const td = document.createElement('td');
      if (i === 0) td.className = 'time';
      if (i === 4) {
        if (it.url) {
          const a = document.createElement('a');
          a.href = it.url;
          a.target = '_blank';
          a.rel = 'noopener noreferrer';
          a.textContent = it.source || 'fuente';
          td.appendChild(a);
        } else {
          td.textContent = it.source || '—';
        }
        if (it.confidence === 'baja') {
          const badge = document.createElement('span');
          badge.className = 'badge';
          badge.textContent = 'verificar';
          td.appendChild(badge);
        }
      } else {
        td.textContent = value;
      }
      tr.appendChild(td);
    });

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
    STATUS.textContent = items.length ? `· ${items.length} resultados` : '· sin datos';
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
