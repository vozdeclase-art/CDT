const $ = (id) => document.getElementById(id);
const ROWS = $('rows');
const EMPTY = $('empty');
const Q = $('q');
const UPDATED = $('updated');
const SOURCE = $('source');
const STATUS = $('status');
const DATE_INPUT = $('date');
const DAYLABEL = $('daylabel');

window.addEventListener('error', (e) => {
  const el = STATUS || document.querySelector('.meta');
  if (el) el.textContent = 'Error: ' + (e.message || 'fallo de script');
});

const todayISO = () => new Date(Date.now() - 3 * 3600 * 1000).toISOString().slice(0, 10);

function addDays(iso, n) {
  const d = new Date(iso + 'T12:00:00');
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
}

function fmtDay(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('es-AR', {
    weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric',
  });
}

let items = [];
let selectedDate = todayISO();

const haystack = (it) => [
  it.time, it.place, it.type, it.reason, it.detail,
  Array.isArray(it.organizers) ? it.organizers.join(' ') : it.organizers,
].join(' ').toLowerCase();

function summarize(text, max = 220) {
  const t = String(text ?? '').trim();
  if (!t) return { summary: '—', detail: '' };
  if (t.length <= max) return { summary: t, detail: '' };

  const cut = t.slice(0, max);
  const ends = [cut.lastIndexOf('. '), cut.lastIndexOf('; '), cut.lastIndexOf(': ')].filter((i) => i > 80);
  const idx = ends.length ? Math.max(...ends) : -1;
  const end = idx > 0 ? idx + 1 : max;
  return { summary: t.slice(0, end).trim(), detail: t };
}

function render() {
  if (!ROWS || !EMPTY) return;
  const q = Q.value.trim().toLowerCase();
  const byDate = items.filter((it) => {
    if (!it.date) return false;
    if (it.date === selectedDate) return true;
    if (it.dateEnd && selectedDate >= it.date && selectedDate <= it.dateEnd) return true;
    return false;
  });
  const filtered = byDate.filter((it) => !q || haystack(it).includes(q));

  DAYLABEL.textContent = `${fmtDay(selectedDate)} · ${byDate.length} actividad(ies)`;
  STATUS.textContent = filtered.length ? `· ${filtered.length} mostrados` : '';
  ROWS.replaceChildren();

  if (filtered.length === 0) {
    EMPTY.hidden = false;
    EMPTY.textContent = q
      ? 'Ninguna coincidencia con esa búsqueda.'
      : (items.length === 0
        ? 'No hay protestas cargadas todavía.'
        : 'No hay protestas cargadas para esta fecha.');
    return;
  }

  EMPTY.hidden = true;

  for (const it of filtered) {
    const tr = document.createElement('tr');
    const organizers = Array.isArray(it.organizers)
      ? it.organizers.filter(Boolean).join(' · ')
      : (it.organizers || '—');

    const timeTd = document.createElement('td');
    timeTd.className = 'time';
    timeTd.textContent = it.time || '—';

    const placeTd = document.createElement('td');
    placeTd.textContent = it.place || '—';

    const typeTd = document.createElement('td');
    typeTd.textContent = it.type || '—';

    const reasonTd = document.createElement('td');
    const { summary, detail } = summarize(it.reason);
    reasonTd.textContent = summary;
    if (it.detail && it.detail !== it.reason) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'link';
      btn.textContent = 'más';
      const box = document.createElement('div');
      box.className = 'detail';
      box.hidden = true;
      box.textContent = it.detail;
      btn.addEventListener('click', () => {
        box.hidden = !box.hidden;
        btn.textContent = box.hidden ? 'más' : 'menos';
      });
      reasonTd.append(btn, box);
    }

    const orgTd = document.createElement('td');
    orgTd.textContent = organizers;

    const srcTd = document.createElement('td');
    if (it.url) {
      const a = document.createElement('a');
      a.href = it.url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.textContent = it.source || 'fuente';
      srcTd.appendChild(a);
    } else {
      srcTd.textContent = it.source || '—';
    }
    if (it.confidence === 'baja') {
      const badge = document.createElement('span');
      badge.className = 'badge';
      badge.textContent = 'verificar';
      srcTd.appendChild(badge);
    }

    tr.append(timeTd, placeTd, typeTd, reasonTd, orgTd, srcTd);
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

function setDate(iso) {
  selectedDate = iso;
  if (DATE_INPUT) DATE_INPUT.value = iso;
  render();
}

if (DATE_INPUT) {
  DATE_INPUT.addEventListener('change', () => {
    if (DATE_INPUT.value) setDate(DATE_INPUT.value);
  });
}
const prevDay = document.getElementById('prevDay');
const nextDay = document.getElementById('nextDay');
const todayBtn = document.getElementById('todayBtn');
if (prevDay) prevDay.addEventListener('click', () => setDate(addDays(selectedDate, -1)));
if (nextDay) nextDay.addEventListener('click', () => setDate(addDays(selectedDate, 1)));
if (todayBtn) todayBtn.addEventListener('click', () => setDate(todayISO()));
if (Q) Q.addEventListener('input', render);
setDate(todayISO());
load();
setInterval(load, 5 * 60 * 1000);
