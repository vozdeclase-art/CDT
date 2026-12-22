const $ = (id) => document.getElementById(id);
const ROWS = $('rows');
const EMPTY = $('empty');
const Q = $('q');
const UPDATED = $('updated');
const SOURCE = $('source');
const STATUS = $('status');
const DATE_INPUT = $('date');
const DAYLABEL = $('daylabel');
const DAYBOARD = document.getElementById('dayboard');
const DAYBOARD_TITLE = document.getElementById('dayboardTitle');
const WEEK_STRIP = document.getElementById('weekStrip');
const TIMELINE = document.getElementById('timeline');
const LEGEND = document.getElementById('legend');
const SIN_HORA = document.getElementById('sinHora');
const SIN_HORA_LIST = document.getElementById('sinHoraList');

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

// Logos reales por entidad. Los variantes regionales (ATE Córdoba,
// CGT Rosario, etc.) heredan el logo de la central gracias a LOGO_RULES.
const LOGO_FILES = {
  'cgt': 'logos/cgt.png',
  'ate': 'logos/ate.png',
  'uom': 'logos/uom.png',
  'apn': 'logos/apn.png',
  'barrios de pie': 'logos/barrios-de-pie.jpg',
  'cta': 'logos/cta.png',
  'cta autonoma': 'logos/cta.png',
  'cta de los trabajadores': 'logos/cta-t.png',
  'sipreba': 'logos/sipreba.png',
  'partido obrero': 'logos/partido-obrero.svg',
  'polo obrero': 'logos/polo-obrero.svg',
};

const LOGO_DARK = new Set(['logos/cta-t.png', 'logos/polo-obrero.svg']);

const LOGO_RULES = [
  ['logos/cta-t.png', /cta de los trabajadores/i],
  ['logos/sipreba.png', /\bsipreba\b/i],
  ['logos/partido-obrero.svg', /partido obrero/i],
  ['logos/polo-obrero.svg', /polo obrero/i],
  ['logos/ate.png', /\bate\b/i],
  ['logos/cgt.png', /\bcgt\b/i],
  ['logos/uom.png', /\buom\b/i],
  ['logos/apn.png', /\bapn\b/i],
  ['logos/barrios-de-pie.jpg', /barrios de pie/i],
  ['logos/cta.png', /\bcta\b/i],
];

function findLogo(name) {
  const key = nameKey(name);
  if (LOGO_FILES[key]) return LOGO_FILES[key];
  for (const [file, re] of LOGO_RULES) if (re.test(key)) return file;
  return null;
}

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
  const file = findLogo(name);
  if (file) {
    const img = document.createElement('img');
    img.className = 'logo-img' + (LOGO_DARK.has(file) ? ' is-dark' : '');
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

  if (!orgs.length) {
    list.append(el('span', 'org-name', '—'));
    td.append(list);
    return td;
  }

  const max = 3;
  const extra = orgs.length - max;
  orgs.slice(0, max).forEach((name) => list.append(orgChip(name)));

  if (extra > 0) {
    list.classList.add('is-collapsed');
    const more = el('button', 'org-more');
    more.type = 'button';
    more.textContent = `+${extra}`;
    more.setAttribute('aria-expanded', 'false');
    more.addEventListener('click', () => {
      const expanded = list.classList.toggle('is-expanded');
      more.textContent = expanded ? 'ocultar' : `+${extra}`;
      more.setAttribute('aria-expanded', String(expanded));
    });
    list.append(more);
  }

  // Las restantes están en el DOM pero ocultas hasta que se abre el desplegable.
  orgs.slice(max).forEach((name) => list.append(orgChip(name)));

  td.append(list);
  td.title = orgs.join(' · ');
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

/* ---------- pan del día: semana + línea de tiempo ---------- */

const TYPE_BY_LABEL = new Map(TYPE_RULES.map((rule) => [rule.label, rule]));
const TONE_COLORS = {
  paro: '#ff8a8a',
  marcha: '#8ab8ff',
  manifestacion: '#f2b52f',
  acto: '#c08cff',
  toma: '#5fd691',
  piquete: '#ff9f43',
  cacerolazo: '#ff7ab8',
  default: '#93a1ae',
};

function parseTime(raw) {
  const s = String(raw || '');
  if (!s.trim()) return null;

  const toMin = (h, m) => (Number(h) || 0) * 60 + (Number(m) || 0);
  const label = () => s.slice(0, 48);

  let m = s.match(/(?:desde|a\s+patr?a\s+de)\s+las\s+(\d{1,2})(?::(\d{2}))?/i);
  if (m) return { start: toMin(m[1], m[2]), end: null, label: label() };

  m = s.match(/(\d{1,2}):(\d{2})\s*(?:→|->|a|hasta)\s*[^,]*?\d{1,2}\s*\/\s*\d{1,2}\s*,?\s*(\d{1,2}):(\d{2})/i);
  if (m) return { start: toMin(m[1], m[2]), end: toMin(m[3], m[4]), label: label() };

  m = s.match(/(\d{1,2}):(\d{2})\s*(?:-|–|—|a|hasta)\s*(\d{1,2}):(\d{2})/i);
  if (m) return { start: toMin(m[1], m[2]), end: toMin(m[3], m[4]), label: label() };

  m = s.match(/(?:de\s+)?(\d{1,2})\s*(?:-|–|—|a|hasta)\s*(\d{1,2})\s*(?:hs|horas?)\b/i);
  if (m) {
    let start = Number(m[1]);
    let end = Number(m[2]);
    if (end <= start) end += 24;
    return { start: start * 60, end: end * 60, label: label() };
  }

  m = s.match(/\bde\s+(\d{1,2})\s*(?:-|–|—|a|hasta)\s*(\d{1,2})(?!\s*\/\s*\d)/i);
  if (m) {
    let start = Number(m[1]);
    let end = Number(m[2]);
    if (end <= start) end += 24;
    return { start: start * 60, end: end * 60, label: label() };
  }

  if (/\b24\s*(?:hs|horas?)\b/i.test(s) && !/\b\d{1,2}:\d{2}\b/.test(s)) return null;

  m = s.match(/(\d{1,2})(?::(\d{2}))?\s*(?:hs|horas?)\b/i);
  if (m) return { start: toMin(m[1], m[2]), end: null, label: label() };

  m = s.match(/pasadas\s+las\s+(\d{1,2})(?::(\d{2}))?/i);
  if (m) return { start: toMin(m[1], m[2]), end: null, label: label() };

  m = s.match(/\b(\d{1,2}):(\d{2})\b/);
  if (m) return { start: toMin(m[1], m[2]), end: null, label: label() };

  return null;
}

function fmtHour(min) {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function shorten(text, max) {
  const t = String(text || '').replace(/\s+/g, ' ').trim();
  return t.length > max ? `${t.slice(0, Math.max(1, max - 1)).trim()}…` : t;
}

function inRange(it, day) {
  if (!it.date) return false;
  if (it.date === day) return true;
  if (it.dateEnd && day >= it.date && day <= it.dateEnd) return true;
  return false;
}

function countsByType(items) {
  const counts = new Map();
  for (const it of items) {
    const meta = typeInfo(it.type);
    counts.set(meta.label, (counts.get(meta.label) || 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1]);
}

function renderLegend(items) {
  if (!LEGEND) return;
  LEGEND.replaceChildren();
  for (const [label, n] of countsByType(items)) {
    const meta = TYPE_BY_LABEL.get(label) || { tone: 'default' };
    const row = el('span', 'legend-item');
    const dot = el('span', 'legend-dot');
    dot.style.setProperty('--c', TONE_COLORS[meta.tone] || TONE_COLORS.default);
    row.append(dot, document.createTextNode(`${label} · ${n}`));
    LEGEND.append(row);
  }
}

function renderWeekStrip(items) {
  if (!WEEK_STRIP) return;
  WEEK_STRIP.replaceChildren();
  for (let i = -3; i <= 3; i++) {
    const day = addDays(selectedDate, i);
    const count = items.filter((it) => inRange(it, day)).length;
    const d = parseISO(day);
    const btn = el('button', 'week-day');
    btn.type = 'button';
    if (day === selectedDate) btn.classList.add('is-selected');
    if (day === todayISO()) btn.classList.add('is-today');
    btn.dataset.date = day;
    btn.setAttribute('aria-label', `${fmtDay(day)}: ${count} actividad(es)`);
    btn.append(
      el('span', 'week-dow', DAYS[d.getDay()]),
      el('span', 'week-date', String(d.getDate())),
      el('span', 'week-count', count ? `${count} actividad(es)` : 'sin actividad'),
    );
    btn.addEventListener('click', () => setDate(day));
    WEEK_STRIP.append(btn);
  }
}

function focusRow(index) {
  const tr = ROWS.querySelector(`tr[data-index="${index}"]`);
  if (!tr) return;
  tr.scrollIntoView({ behavior: 'smooth', block: 'center' });
  tr.classList.remove('is-focus');
  void tr.offsetWidth;
  tr.classList.add('is-focus');
  setTimeout(() => tr.classList.remove('is-focus'), 1900);
}

function renderSinHora(items) {
  if (!SIN_HORA) return;
  SIN_HORA_LIST.replaceChildren();
  if (!items.length) {
    SIN_HORA.hidden = true;
    return;
  }
  SIN_HORA.hidden = false;
  for (const { it, index } of items) {
    const meta = typeInfo(it.type);
    const chip = el('button', 'sin-chip');
    chip.type = 'button';
    chip.classList.add('sin-' + meta.tone);
    chip.title = `${it.place || 'Sin lugar'} · ${it.reason || ''}`;
    chip.append(document.createTextNode(shorten(it.place || it.reason || 'Actividad sin hora', 80)));
    chip.addEventListener('click', () => focusRow(index));
    SIN_HORA_LIST.append(chip);
  }
}

function renderTimeline(items) {
  if (!TIMELINE) return;
  TIMELINE.replaceChildren();

  const timed = [];
  const untimed = [];
  items.forEach((it, index) => {
    const t = parseTime(it.time);
    if (t) timed.push({ it, index, t });
    else untimed.push({ it, index });
  });

  if (!timed.length) {
    const box = el('div', 'timeline-empty');
    box.textContent = 'Sin horarios explícitos en esta carga. Verificá la lista de abajo.';
    TIMELINE.append(box);
    renderSinHora(untimed);
    return;
  }

  const sorted = timed.slice().sort((a, b) => a.t.start - b.t.start || a.index - b.index);
  const lanes = [];
  for (const item of sorted) {
    const start = item.t.start;
    const end = item.t.end ?? start + 60;
    let lane = lanes.findIndex((l) => start >= l.end);
    if (lane === -1) {
      lane = lanes.length;
      lanes.push({ end });
    } else if (end > lanes[lane].end) {
      lanes[lane].end = end;
    }
    item.lane = lane;
  }

  const axis = el('div', 'timeline-axis');
  for (let h = 0; h <= 24; h += 3) {
    const tick = el('span', 'axis-tick', `${String(h).padStart(2, '0')}:00`);
    tick.style.left = `${(h / 24) * 100}%`;
    axis.append(tick);
  }
  TIMELINE.append(axis);

  const track = el('div', 'timeline-track');
  track.style.setProperty('--lanes', String(lanes.length));

  for (const item of sorted) {
    const lane = el('div', 'tl-lane');
    lane.style.top = `${item.lane * 30}px`;

    const left = (item.t.start / 1440) * 100;
    const end = item.t.end ?? item.t.start + 60;
    const width = Math.max(((end - item.t.start) / 1440) * 100, 1.8);
    const meta = typeInfo(item.it.type);
    const btn = el('button', `tl-event tl-${meta.tone}`);
    btn.type = 'button';
    btn.style.left = `${left}%`;
    btn.style.width = `${width}%`;
    btn.dataset.index = String(item.index);
    btn.title = `${fmtHour(item.t.start)}${item.t.end ? '–' + fmtHour(item.t.end) : ''} · ${item.it.place || 'Sin lugar'} · ${item.it.reason || ''}`;
    btn.append(el('span', 'tl-time', fmtHour(item.t.start)));
    if (item.it.place) btn.append(document.createTextNode(shorten(item.it.place, 28)));
    btn.addEventListener('click', () => focusRow(item.index));
    lane.append(btn);
    track.append(lane);
  }

  TIMELINE.append(track);
  renderSinHora(untimed);
}

function renderDayboard(filtered, allItems) {
  if (!DAYBOARD) return;
  if (!filtered.length) {
    DAYBOARD.hidden = true;
    return;
  }
  DAYBOARD.hidden = false;
  if (DAYBOARD_TITLE) DAYBOARD_TITLE.textContent = fmtDay(selectedDate);
  renderLegend(filtered);
  renderWeekStrip(allItems);
  renderTimeline(filtered);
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
    if (DAYBOARD) DAYBOARD.hidden = true;
    EMPTY.hidden = false;
    EMPTY.textContent = q
      ? 'Ninguna coincidencia con esa búsqueda.'
      : (items.length === 0
        ? 'No hay protestas cargadas todavía.'
        : 'No hay protestas cargadas para esta fecha.');
    return;
  }

  EMPTY.hidden = true;

  let rowIndex = 0;
  for (const it of filtered) {
    const tr = document.createElement('tr');
    tr.dataset.index = String(rowIndex);
    tr.dataset.tone = typeInfo(it.type).tone;
    rowIndex++;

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

  renderDayboard(filtered, items);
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