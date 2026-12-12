# PaperQuiz 🇲🇽

Juego de preguntas con tarjetas QR (estilo Plickers) para clase. Sin internet, sin celulares de alumnos: la cámara de la laptop lee todas las tarjetas a la vez.
Parte de **Docente Digital**.

## Dos versiones, un solo código
| Versión | Dónde | Para qué |
|---|---|---|
| **Sin internet** | `offline/PaperQuiz-sin-internet/` (o el .zip) | Copiar a una USB/laptop y abrir `index.html`. Funciona en lugares remotos. |
| **En línea (GitHub Pages)** | carpeta `docs/` publicada en `https://<usuario>.github.io/PaperQuiz/` | Abrir desde cualquier laptop con internet e **instalar como app (PWA)**; después también funciona sin internet. |

## Celular como cámara (solo en línea)
En la versión de GitHub Pages, durante el juego pulsa «📱 Celular como cámara», escanea el código con el celular y apóyalo al frente del salón. El celular lee las tarjetas y manda las respuestas a la laptop (conexión directa vía PeerJS; necesita internet en ambos). La versión sin internet usa la cámara de la laptop.

## Estilos y temas
El juego tiene 4 estilos (Papeles, Serio, Juvenil neón y Lotería clásico) y cada uno acepta los temas de temporada (Normal, San Valentín, Primavera, Verano, Fiestas patrias, Día de Muertos, Navidad, Fiesta mexicana). Se eligen en los dos selectores del encabezado.

## Importar preguntas
En «Preguntas» → «Importar de Word o Excel» (.docx, .xlsx, .csv; funciona sin internet). Excel: columnas Pregunta, A, B, C, D, Correcta. Word: pregunta, líneas A) B) C) D) y «Respuesta: B» (o la correcta en negritas o con *). Hay botón para bajar la plantilla.

## Publicar la versión en línea
1. Crea un repositorio `PaperQuiz` en GitHub y sube esta carpeta.
2. Settings → Pages → Source: `Deploy from a branch` → Branch `main`, carpeta `/docs`.
3. Abre la dirección que te da GitHub y en Chrome/Edge usa «Instalar».

## Modificar y reconstruir
```
npm install
node build.js     # genera dist/ ; copia dist/* a docs/ y a offline/
```
Código en `src/` (app.js, estilos.css, tema.css, index.tpl.html). Pruebas en `pruebas/` (Playwright).

## Conexión con Mi Bitácora (fase 2)
Dentro de un `<iframe>` de Mi Bitácora, el juego habla por `postMessage` (solo si `window.parent !== window`; abierto solo no manda nada):
- Juego → MB: `pq:listo` al cargar y al volver al inicio; `pq:resultados` una sola vez al terminar (solo grupos de MB).
- MB → juego: `pq:grupo` (crea o actualiza el grupo por `grupoId`). La tarjeta «Q7» es el alumno con `n: 7`; si nadie tiene ese número, la lectura se ignora.
- Prueba: `pruebas/puente-mb.js`.
