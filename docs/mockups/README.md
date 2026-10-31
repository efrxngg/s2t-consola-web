# Mockups del Módulo de Transporte SCRUM2TRANS

Pantallas del canvas de diseño del MVP. Sirven como **referencia visual y de contenido** para construir
`s2t-consola-web` en React; no son código para copiar tal cual.

## Cómo leer los archivos

- Cada `pantallas/*.dc.html` es una pantalla. El marcado visible está dentro de `<x-dc>…</x-dc>`, con estilos inline.
- Los datos de ejemplo y la lógica interactiva están en el `<script type="text/x-dc">` al final (`renderVals()`).
- `{{valor}}`, `<sc-for>` y `<sc-if>` son la sintaxis del canvas: equivalen a interpolación, `map()` y renderizado
  condicional en React.
- Los archivos dependen del motor del canvas (`support.js`), así que no se abren directo en el navegador.
- `canvas.json` indica el título de cada pantalla y cómo estaban ordenadas.
- Lo que aparece entre corchetes, como `[fecha]` o `[valor]`, son datos que la empresa todavía no definió.

## Pantallas y alcance del MVP

| Archivo | Pantalla | ¿En el MVP? |
| --- | --- | --- |
| Main.dc.html | Tablero de viajes | Sí |
| Solicitud.dc.html | 1 · Solicitud de cotización | Sí |
| Cotizacion.dc.html | 2 · Cotización (ruta autorizada y tipo de vehículo) | Sí |
| Capacidad.dc.html | 3 · Verificar transportista | Sí |
| Aprobacion.dc.html | 4 · Aprobación | Sí, solo la aprobación; la generación de documentos es fase siguiente |
| Parametrizacion.dc.html | Parametrización | Sí: rutas, vehículos y choferes. Las pestañas de alimentación, descanso y combustible son fase siguiente |
| Accesos.dc.html | Usuarios, roles y permisos | Sí |
| Expediente.dc.html | Expediente del viaje | Parcial: referencia para el detalle; etapas y hoja de ruta son fase siguiente |
| CPIC_MCI.dc.html | CPIC y reparto en MCI | No, fase siguiente |
| Liquidacion.dc.html | Liquidación del viaje | No, fase siguiente |
| ChecklistMovil.dc.html | Check list del conductor (móvil) | No, fase siguiente |
| EntregaMovil.dc.html | Evidencia de entrega (móvil) | No, fase siguiente |

## Estilo visual de los mockups

| Token | Valor | Uso |
| --- | --- | --- |
| Tinta | `#14202B` | Texto principal, encabezado, botones primarios, estado Facturado |
| Fondo | `#EEF1F4` | Fondo de página |
| Superficie | `#FFFFFF` | Tarjetas y tablas |
| Acento | `#E8A317` | Acción principal, paso actual, alertas (siempre con texto oscuro) |
| Alerta suave | `#FFF4D6` con borde `#E8A317` | Avisos y diferencias |
| Azul | `#1F4E73` sobre `#DCE8F2` | Estados informativos, chips |
| Texto secundario | `#4F5B66` | Etiquetas y ayudas |
| Bordes | `#C9D1D9` y `#E1E6EB` | Tarjetas y filas |
| Tipografía | IBM Plex Sans y IBM Plex Mono | Interfaz, y placas o números de documento |

El stack del PRD usa shadcn (base neutral) y la fuente Geist: al implementar, manda el stack y estos valores se
mapean a sus variables de tema.

## Cómo usarlo con Claude Code

1. Descomprime esta carpeta en el repo, por ejemplo en `docs/mockups/`.
2. En el `CLAUDE.md` del repo, menciónala entre comillas invertidas para que se lea solo cuando haga falta:
   `Los mockups de referencia están en docs/mockups/ (ver su README.md).`
3. Pide cada pantalla apuntando al archivo, por ejemplo:
   `Implementa la ruta /solicitudes/nueva en s2t-consola-web tomando como referencia @docs/mockups/pantallas/Solicitud.dc.html y el requisito R03 de @docs/prd-mvp.md`
