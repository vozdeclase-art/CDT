# CDT — protestas del día

Tabla estática con las protestas del día en Argentina: hora, lugar, motivo y quién convoca.
Incluye búsqueda en el navegador (lugar, hora, motivo o convocantes).

## Cómo funciona

- `index.html` + `styles.css` + `app.js`: sitio estático. Descarga `data/protests.json` y la muestra.
- `collector/fetch.mjs`: lee las fuentes de `sources.json` y normaliza las filas.
- `collector/publish.mjs`: ejecuta el colector y, si el dato cambió, lo commitea al repo por API de GitHub.
- `data/protests.json`: dato publicado. Empieza vacío a propósito.

## Datos

No hay una API oficial única de protestas en Argentina. El sitio **no inventa filas**:
si no hay fuentes configuradas, la tabla muestra "sin datos" y el colector no toca el archivo.

Para activar la carga automática, agregá fuentes en `sources.json`:

```json
{
  "sources": [
    { "name": "Mi fuente", "url": "https://.../protestas.json" }
  ]
}
```

Cada fuente debe devolver un array de objetos (o `{ "items": [...] }`) con campos
`time` / `hora`, `place` / `lugar`, `reason` / `motivo` y `organizers` / `convocantes`
(se aceptan variantes).

## Publicación automática

Un job se ejecuta cada 8 horas, ejecuta el colector y commitea el cambio por API si hubo cambios.
El sitio se sirve desde GitHub Pages, así que la publicación es el propio commit.

## Notas

- Revisá siempre las fuentes antes de confiar en la tabla: la automatización refleja lo que la fuente diga.
- El repo es público porque GitHub Pages gratis requiere repo público.
