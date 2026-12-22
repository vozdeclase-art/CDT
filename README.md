# CDT — protestas del día

Tabla estática con las protestas del día en Argentina: hora, lugar, motivo y quién convoca.
Incluye búsqueda en el navegador (lugar, hora, motivo o convocantes).

## Cómo funciona

- `index.html` + `styles.v3.css` + `app.v4.js`: sitio estático (con `app.js` como espejo). Descarga `data/protests.json` y la muestra.
- `collector/fetch.mjs`: usa Google Noticias (6 búsquedas, últimas 48h), normaliza las filas y les asigna fecha. No lee `sources.json`.
- `collector/publish.mjs`: fusiona las filas nuevas con las existentes (dedupe por URL/contenido), descarta filas sin fecha y commitea solo si hubo cambios. Nunca reemplaza el dataset.
- `data/protests.json`: dato publicado.

## Datos

No hay una API oficial única de protestas en Argentina. El sitio **no inventa filas**: el colector parte de titulares de Google Noticias y describe lo que la fuente diga.

La carga automática corre cada 8 horas en GitHub Actions y se fusiona con lo que ya hay. Si una fila no tiene fecha o ya está, se descarta; las existentes se conservan. `sources.json` quedó vacío y no se usa.

## Diseño

- Columnas: Fecha, Horario, Lugar, Tipo, Motivo, Convoca y Fuente.
- El tipo se muestra en mayúsculas con un icono: PARO, MARCHA, MANIFESTACIÓN, ACTO, TOMA/ACAMPE, PICETE, CACErolazo o SIN TIPO.
- **Pan del día:** franja de 7 días con conteos y línea de tiempo de 24 h con los bloques de actividad. Click en un bloque o en un chip “sin hora” lleva a la fila correspondiente y la resalta.
- La columna **Convoca** muestra las 3 primeras entidades y un botón `+N` para desdoblar todas y sus logos.
- Cada convocante aparece con un logo real cuando existe en `logos/` (CGT, ATE, CTA, CTA-T, UOM, APN, Barrios de Pie, SiPreBA, Partido Obrero y Polo Obrero). Las variantes regionales (ATE Córdoba, CGT Rosario, CTA Córdoba, etc.) heredan el logo de la central. Las agrupaciones genéricas sin logo oficial quedan en monograma con color.
- Para agregar un logo: poné el archivo en `logos/`, sumá su ruta a `LOGO_FILES` y, si es una variante, a `LOGO_RULES` en `app.v4.js`. Si el logo es blanco/transparente y necesita fondo oscuro, agregá su ruta a `LOGO_DARK`.

## Archivos

- `index.html`, `styles.v3.css`, `app.v4.js` — la app (`app.js` es espejo).
- `logos/` — logos reales por entidad.
- `data/protests.json` — dato publicado.
- `collector/` — colector y publicación.

## Publicación automática

Un job se ejecuta cada 8 horas, ejecuta el colector y commitea el cambio por API si hubo cambios.
El sitio se sirve desde GitHub Pages, así que la publicación es el propio commit.

## Notas

- Revisá siempre las fuentes antes de confiar en la tabla: la automatización refleja lo que la fuente diga.
- El repo es público porque GitHub Pages gratis requiere repo público.
