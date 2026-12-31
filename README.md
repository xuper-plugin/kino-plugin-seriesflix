# Seriesflix — plugin de Kino

**Series** en latino, castellano o subtituladas, a través de [Seriesflix](https://seriesflixhd.boats), con el catálogo de TMDB.
Necesita Kino 0.9.93 o posterior. Solo series: el sitio no tiene películas.

Es la misma fuente que el plugin **Latino** trae entre las suyas (`src/sources/seriesflix.js` allá); este plugin va solo.
Los servidores los abre **Kino Resolver** (`xuper-plugin/kino-plugin-kino-resolver`): mientras falte, la pantalla muestra el botón para
instalarlo y no reproduce nada.

## Instalar

En Kino: **Plugins ▸ Agregar plugins ▸ +** (en la TV, **Ajustes ▸ Plugins ▸ +**), y pega la dirección de este repositorio.

## Qué trae

- **Inicio** con trece filas de TMDB, todas de series: populares, en emisión, mejor valoradas, por género (acción y aventura,
  comedia, ciencia ficción y fantasía, drama, crimen, misterio, reality), infantil, documentales y anime. Cada título lleva sus
  géneros, así el Inicio de Kino lo archiva en la fila de cada género.
- **Categorías** con los géneros de series de TMDB, **búsqueda** y **episodios**.
- **Copias por idioma y servidor.** La página de cada episodio ofrece latino, castellano y subtitulado. La primera copia que abre
  se reproduce y las demás quedan en el menú **Servidor** (hasta ocho), sin abrirlas de antemano.
- **Idioma preferido** (ajuste): latino (por defecto), castellano o subtitulado; los otros dos van después. Dentro de cada idioma,
  primero Nupload y luego Voe.
- **Descargas** sin conexión en el teléfono.
- Textos en español e inglés.

## Notas

- **El sitio cambia de dirección:** hoy es `seriesflixhd.boats`. Las anteriores (`.pw`, `.casa` y `.best`) siguen declaradas, porque Kino
  revisa cada salto de una redirección.
- Si Kino Resolver no puede con un servidor, el plugin lo intenta en el navegador oculto de Kino (el manifest pide `browser`; se muestra en
  rojo al instalar), igual que `fetchHosts: "any"` y `streamHosts: "any"`, que cubren los servidores que cambian de dominio.
- Para encontrar la serie en el sitio se usan sus nombres en TMDB (es-MX, es-ES, original e inglés) y su año, que se guardan 7 días.
  Otra serie con el mismo nombre se descarta por el año.
- Que haya o no un episodio depende del sitio, no del plugin.

## Desarrollo

```
npm run build                       # empaqueta src/ en plugin.js (esbuild)
node --test test/plugin.test.mjs    # sin red: un Seriesflix simulado, con sus bloques por idioma y una página de nupload ofuscada igual
node sdk/validate.mjs .             # el manifest, como lo revisa Kino
```

`plugin.js` está generado desde `src/`: edita `src/` y vuelve a empaquetar. `sdk/` y `contract.json` son el kit de pruebas abierto
de Kino (Apache-2.0). Usa este plugin con contenido que tengas derecho a ver.
