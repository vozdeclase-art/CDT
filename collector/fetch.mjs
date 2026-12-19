import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');

/**
 * Recoge protestas desde las fuentes configuradas en sources.json.
 * Cada fuente devuelve JSON: un array, o un objeto con .items / .results.
 * Filas admitidas: {time, place, reason, organizers} o variantes en español.
 * Devuelve null si no hay fuentes o todas fallan (nunca inventa datos).
 */
export async function collect() {
  const cfgPath = path.join(ROOT, 'sources.json');
  if (!fs.existsSync(cfgPath)) return null;

  let cfg;
  try {
    cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
  } catch {
    return null;
  }

  const sources = Array.isArray(cfg.sources) ? cfg.sources : [];
  if (sources.length === 0) return null;

  const items = [];
  const seen = new Set();
  const labels = [];

  for (const src of sources) {
    if (!src.url) continue;
    try {
      const res = await fetch(src.url, { signal: AbortSignal.timeout(15000) });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      const raw = Array.isArray(data) ? data : (data.items ?? data.results ?? []);
      const label = src.name || new URL(src.url).host;
      labels.push(label);

      for (const row of raw) {
        const item = normalize(row);
        if (!item.place && !item.reason) continue;
        const key = [item.time, item.place, item.reason].join('|').toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        items.push(item);
      }
    } catch (err) {
      console.error('fuente falló:', src.url, '-', err.message);
    }
  }

  if (labels.length === 0) return null;
  return { items, source: labels.join(', ') };
}

function normalize(row) {
  if (typeof row === 'string') {
    return { time: '', place: row, reason: '', organizers: [] };
  }
  const pick = (...keys) => {
    for (const k of keys) {
      const v = row?.[k];
      if (v !== undefined && v !== null && String(v).trim() !== '') return String(v).trim();
    }
    return '';
  };

  const org = row?.organizers ?? row?.convocantes ?? row?.convocan ?? row?.who ?? null;

  return {
    time: pick('time', 'hora', 'start_time', 'start'),
    place: pick('place', 'lugar', 'location', 'city'),
    reason: pick('reason', 'motivo', 'theme', 'cause', 'title'),
    organizers: org ? (Array.isArray(org) ? org.map(String) : [String(org)]) : [],
  };
}
