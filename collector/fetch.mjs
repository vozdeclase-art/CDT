import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');

const QUERIES = [
  'movilización Argentina',
  'protesta Argentina',
  'acto de protesta Argentina',
  'manifestación Argentina',
  'piquetes Argentina',
  'paro Argentina',
];

const MAX_PER_QUERY = 25;
const MAX_ARTICLES = 60;
const WINDOW_HOURS = 48;

const CITIES = [
  'Buenos Aires', 'Córdoba', 'Rosario', 'La Plata', 'Mendoza', 'San Juan', 'Tucumán',
  'Salta', 'Corrientes', 'Neuquén', 'Río Negro', 'Chubut', 'Santa Fe', 'Entre Ríos',
  'San Luis', 'La Rioja', 'Catamarca', 'Santiago del Estero', 'Jujuy', 'Formosa',
  'Chaco', 'Mar del Plata', 'Bariloche', 'Comodoro Rivadavia', 'Posadas', 'Resistencia',
  'Paraná', 'Santa Rosa', 'Rawson', 'Ushuaia',
];

const PROTEST_WORDS = [
  'protesta', 'protestas', 'movilización', 'movilizacion', 'manifestación', 'manifestacion',
  'acto', 'piquete', 'paro', 'marcas', 'convoca', 'convocan', 'marcha', 'marchas',
];

const ORG_RE = /(?:convoca|convocan|convocado|convocada|organiza|organizan|organizado|organizada|en convocatoria de)\s+(?:por\s+)?([^.,;\n]{3,140})/i;

function parseRss(xml) {
  const items = [];
  for (const block of xml.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
    const g = (tag) => {
      const m = block[1].match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`));
      return m ? m[1].replace(/\s+/g, ' ').trim() : '';
    };
    if (!g('link')) continue;
    items.push({ title: g('title'), link: g('link'), date: g('pubDate') });
  }
  return items;
}

function decodeEntities(s) {
  return s
    .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#039;/g, "'")
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ');
}

function htmlToText(html) {
  return decodeEntities(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
  );
}

function hoursSince(dateStr) {
  const t = Date.parse(dateStr);
  if (Number.isNaN(t)) return Infinity;
  return (Date.now() - t) / 36e5;
}

function findPlace(text) {
  for (const city of CITIES) {
    if (new RegExp(`\\b${city.replace(/\./g, '\\.')}\\b`, 'i').test(text)) return city;
  }
  const specific = text.match(/\b(?:Plaza|Plazas|Congreso|Parque|Puerto|Estadio)\s+[A-ZÁÉÍÓÚ][^.,;\n]{2,40}/);
  return specific ? specific[0].trim() : '';
}

function findTime(text) {
  let m = text.match(/\ba las\s+(\d{1,2})[:h](\d{2})\b/i);
  if (m) return `${Number(m[1])}:${m[2]}`;
  m = text.match(/\b(\d{1,2})[:h](\d{2})\b/);
  if (m) return `${Number(m[1])}:${m[2]}`;
  m = text.match(/\bde\s+(\d{1,2})\s*a\s+(\d{1,2})\b/i);
  if (m) return `${m[1]}-${m[2]} h`;
  return '';
}

function findOrganizers(text) {
  const m = text.match(ORG_RE);
  if (!m) return [];
  return [m[1].replace(/^(?:el|la|los|las)\s+/i, '').slice(0, 140)];
}

function cleanTitle(title) {
  return decodeEntities(title)
    .replace(/\s*[-\|–—]\s*[^|–—]{2,60}$/, '')
    .trim();
}

const confidence = ({ place, time }) => (place && time ? 'alta' : place ? 'media' : 'baja');

const AR_OFFSET_MS = -3 * 3600 * 1000;
function arDate(dateStr) {
  const t = Date.parse(dateStr);
  if (Number.isNaN(t)) return '';
  return new Date(t + AR_OFFSET_MS).toISOString().slice(0, 10);
}

export async function collect() {
  const found = [];
  const seenLinks = new Set();

  for (const q of QUERIES) {
    let xml = '';
    try {
      const res = await fetch(
        `https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=es-AR&gl=AR&ceid=AR:es`,
        { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(15000) }
      );
      if (!res.ok) continue;
      xml = await res.text();
    } catch (err) {
      console.error('search failed:', q, '-', err.message);
      continue;
    }

    for (const item of parseRss(xml).slice(0, MAX_PER_QUERY)) {
      if (seenLinks.has(item.link)) continue;
      seenLinks.add(item.link);
      found.push(item);
    }
  }

  const out = [];
  for (const cand of found.slice(0, MAX_ARTICLES)) {
    if (hoursSince(cand.date) > WINDOW_HOURS) continue;

    let text = cand.title;
    let sourceName = '';

    try {
      const res = await fetch(cand.link, {
        redirect: 'follow',
        headers: { 'User-Agent': 'Mozilla/5.0 (Android; Mobile) AppleWebKit/537.36' },
        signal: AbortSignal.timeout(12000),
      });
      const html = await res.text();
      if (!/google\.com\/rss\/articles/i.test(cand.link) && html.length > 2000) {
        text = htmlToText(html).slice(0, 30000);
        sourceName = new URL(res.url).host;
      }
    } catch {
      // se queda con el título
    }

    const hay = `${cand.title} ${text}`.toLowerCase();
    if (!PROTEST_WORDS.some((w) => hay.includes(w))) continue;

    if (!/argentina|\b(?:buenos aires|córdoba|rosario|la plata|mendoza|san juán|tucumán|salta|corrientes|neuquén|río negro|chubut|santa fe|entre ríos|san luis|la rioja|catamarca|santiago del estero|jujuy|formosa|chaco|mar del plata|bariloche)\b/i.test(hay)) {
      continue;
    }

    const place = findPlace(text || cand.title);
    const time = findTime(text || cand.title);
    const organizers = findOrganizers(text || cand.title);
    const date = arDate(cand.date);
    if (!date) continue;

    out.push({
      date,
      time,
      place,
      reason: cleanTitle(cand.title) || text.slice(0, 240),
      organizers,
      source: sourceName || 'Google Noticias',
      url: cand.link,
      foundAt: new Date().toISOString(),
      confidence: confidence({ place, time }),
    });

    if (out.length >= MAX_ARTICLES) break;
  }

  return { items: out, source: 'Google Noticias' };
}
