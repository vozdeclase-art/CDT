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

const AR_OFFSET_MS = -3 * 3600 * 1000;
const todayISO = () => new Date(Date.now() + AR_OFFSET_MS).toISOString().slice(0, 10);

const DAYS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];

function parseISO(iso) {
  const [y, m, d] = String(iso).split('-').map(Number);
  return new Date(y, m - 1, d);
}

function addDays(iso, n) {
  const d = parseISO(iso);
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function dmy(iso) {
  const d = parseISO(iso);
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function fmtDay(iso) {
  return parseISO(iso).toLocaleDateString('es-AR', {
    weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric',
  });
}

function dateInfo(it) {
  const end = it.dateEnd && it.dateEnd !== it.date ? it.dateEnd : null;
  if (!end) {
    const d = parseISO(it.date);
    return { main: dmy(it.date), sub: DAYS[d.getDay()], range: false };
  }
  const a = parseISO(it.date);
  const b = parseISO(end);
  const sameMonth = a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth();
  return {
    main: sameMonth
      ? `${a.getDate()}–${b.getDate()}/${String(a.getMonth() + 1).padStart(2, '0')}`
      : `${dmy(it.date)}–${dmy(end)}`,
    sub: 'rango',
    range: true,
  };
}

const TYPE_RULES = [
  { re: /(paro|huelga|cese de actividades)/, label: 'PARO', icon: 'paro', tone: 'paro' },
  { re: /(toma|acampe)/, label: 'TOMA/ACAMPE', icon: 'toma', tone: 'toma' },
  { re: /piquete/, label: 'PICETE', icon: 'piquete', tone: 'piquete' },
  { re: /cacerolazo/, label: 'CACE' + 'ROLAZO', icon: 'cacerolazo', tone: 'cacerolazo' },
  { re: /marcha/, label: 'MARCHA', icon: 'marcha', tone: 'marcha' },
  { re: /manifestaci[oó]n/, label: 'MANIFESTACIÓN', icon: 'megaphone', tone: 'manifestacion' },
  { re: /acto/, label: 'ACTO', icon: 'acto', tone: 'acto' },
];

function typeInfo(raw) {
  const t = String(raw || '').toLowerCase();
  for (const rule of TYPE_RULES) if (rule.re.test(t)) return rule;
  return { label: 'SIN TIPO', icon: 'default', tone: 'default' };
}

function cleanTime(raw) {
  let s = String(raw || '—').trim();
  if (!s || s === '—') return '—';
  const m = s.match(/^(lunes|martes|miércoles|miercoles|jueves|viernes|sábado|sabado|domingo)\s+(\d{1,2}\/\d{1,2})(\s*[–-]\s*\d{1,2}\/\d{1,2})?,?\s*/i);
  if (m && !m[3]) {
    const rest = s.slice(m[0].length).replace(/^[\s,;]+/, '');
    if (rest) s = rest;
  }
  return s || '—';
}

function icon(name, className) {
  const svg = document.createElement('svg');
  svg.setAttribute('class', className);
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  const use = document.createElement('use');
  use.setAttribute('href', '#i-' + name);
  svg.appendChild(use);
  return svg;
}

function el(tag, className, text) {
  const n = document.createElement(tag);
  if (className) n.className = className;
  if (text != null) n.textContent = text;
  return n;
}

function renderDateCell(it) {
  const td = el('td');
  td.className = 'date-cell';
  td.dataset.label = 'Fecha';
  const info = dateInfo(it);
  const tile = el('span', 'date-tile');
  tile.append(el('span', 'date-main', info.main), el('span', 'date-sub', info.sub));
  td.append(tile);
  return td;
}

function renderTimeCell(it) {
  const td = el('td');
  td.className = 'time-cell';
  td.dataset.label = 'Horario';
  const line = el('div', 'time-line');
  line.append(icon('clock', 'time-icon'));
  line.append(el('span', 'time-text', cleanTime(it.time)));
  td.append(line);
  return td;
}

function renderTypeCell(it) {
  const td = el('td');
  td.className = 'type-cell';
  td.dataset.label = 'Tipo';
  const meta = typeInfo(it.type);
  const badge = el('span', 'type type-' + meta.tone);
  badge.append(icon(meta.icon, 'type-icon'));
  badge.append(el('span', 'type-label', meta.label));
  td.append(badge);
  return td;
}

// Agregá acá el archivo por entidad para usar un logo real:
// const LOGO_FILES = { cgt: 'logos/cgt.svg', ate: 'logos/ate.svg' };
const LOGO_FILES = {};

function normalizeOrgs(value) {
  if (Array.isArray(value)) return value.map((v) => String(v).trim()).filter(Boolean);
  return String(value || '').split(/[·\n]/).map((v) => v.trim()).filter(Boolean);
}

function nameKey(name) {
  return String(name).normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

function initials(name) {
  const clean = String(name).replace(/\(.*?\)/g, '').trim();
  const words = clean.split(/\s+/).filter(Boolean);
  if (!words.length) return '?';
  const first = words[0];
  if (/^[A-ZÁÉÍÓÚÑ]{2,6}$/.test(first)) return first;
  return ((words[0]?.[0] || '') + (words[1]?.[0] || '')).toUpperCase() || '?';
}

function hueFor(name) {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) % 360;
  return h;
}

function monogram(name) {
  const mark = el('span', 'logo');
  mark.textContent = initials(name);
  mark.style.background = `hsl(${hueFor(name)} 65% 42%)`;
  mark.title = name;
  return mark;
}

function orgChip(name) {
  const chip = el('span', 'org');
  const file = LOGO_FILES[nameKey(name)];
  if (file) {
    const img = document.createElement('img');
    img.className = 'logo-img';
    img.src = file;
    img.alt = '';
    img.loading = 'lazy';
    img.onerror = () => img.replaceWith(monogram(name));
    chip.append(img);
  } else {
    chip.append(monogram(name));
  }
  chip.append(el('span', 'org-name', name));
  chip.title = name;
  return chip;
}

function renderOrgsCell(it) {
  const td = el('td');
  td.className = 'orgs-cell';
  td.dataset.label = 'Convoca';
  const orgs = normalizeOrgs(it.organizers);
  const list = el('div', 'org-list');
  const max = 3;
  orgs.slice(0, max).forEach((name) => list.append(orgChip(name)));
  if (orgs.length > max) list.append(el('span', 'org-more', `+${orgs.length - max}`));
  if (!orgs.length) list.append(el('span', 'org-name', '—'));
  td.append(list);
  if (orgs.length) td.title = orgs.join(' · ');
  return td;
}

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

let items = [];
let selectedDate = todayISO();

function render() {
  if (!ROWS || !EMPTY) return;
  const q = Q.value.trim().toLowerCase();
  const byDate = items.filter((it) => {
    if (!it.date) return false;
    if (it.date === selectedDate) return true;
    if (it.dateEnd && selectedDate >= it.date && selectedDate <= it.dateEnd) return true;
    return false;
  });
  const filtered = byDate.filter((it) => {
    if (!q) return true;
    const hay = [
      it.time, it.place, it.type, it.reason, it.detail,
      Array.isArray(it.organizers) ? it.organizers.join(' ') : it.organizers,
    ].join(' ').toLowerCase();
    return hay.includes(q);
  });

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

    tr.append(renderDateCell(it), renderTimeCell(it));

    const tdPlace = el('td');
    tdPlace.className = 'place-cell';
    tdPlace.dataset.label = 'Lugar';
    tdPlace.textContent = it.place || '—';
    tr.append(tdPlace);

    tr.append(renderTypeCell(it));

    const tdReason = el('td');
    tdReason.dataset.label = 'Motivo';
    const { summary, detail } = summarize(it.reason);
    tdReason.append(el('span', 'reason-text', summary));
    if (it.detail && it.detail !== it.reason) {
      const btn = el('button', 'link', 'más');
      btn.type = 'button';
      const box = el('div', 'detail', detail);
      box.hidden = true;
      btn.addEventListener('click', () => {
        box.hidden = !box.hidden;
        btn.textContent = box.hidden ? 'más' : 'menos';
      });
      tdReason.append(btn, box);
    }
    tr.append(tdReason);

    tr.append(renderOrgsCell(it));

    const tdSrc = el('td');
    tdSrc.dataset.label = 'Fuente';
    if (it.url) {
      const a = document.createElement('a');
      a.href = it.url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.textContent = it.source || 'fuente';
      tdSrc.append(a);
    } else {
      tdSrc.textContent = it.source || '—';
    }
    if (it.confidence === 'baja') {
      tdSrc.append(el('span', 'badge', 'verificar'));
    }
    tr.append(tdSrc);

    ROWS.append(tr);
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