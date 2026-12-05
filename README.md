# s2t-consola-web

Consola del personal interno (Comercial, Operaciones y Gerencia) del MVP del Módulo de Transporte SCRUM2TRANS. Solo habla con `s2t-consola-bff` por `/api`.

- PRD: [docs/prd-mvp.md](docs/prd-mvp.md)
- Mockups de referencia: [docs/mockups/](docs/mockups/README.md)
- Formatos originales de la empresa: [docs/formatos/](docs/formatos/)

## Pantallas

| Ruta | Pantalla | Requisitos |
| --- | --- | --- |
| `/ingreso` | Elegir usuario y rol (seguridad simulada) | — |
| `/` | Tablero: conteo por estado, búsqueda, «Requiere atención», documentos por vencer, exportar a Excel | R01, R02, R21 |
| `/solicitudes/nueva` | Solicitud de cotización con cliente registrado o prospecto y respaldo PDF/.eml | R03, R04, R05 |
| `/expedientes/:id` | Paso 1 · solicitud, cliente y respaldos | R03–R05 |
| `/expedientes/:id/cotizacion` | Paso 2 · ruta autorizada, tipo de vehículo, tarifa, ajuste, rubros del formato 2, valor manual, envío, aceptación e impresión según el formato 2 | R06–R08, R19, R20, R24, R27 |
| `/expedientes/:id/verificacion` | Paso 3 · unidades, chofer y auxiliar: Cumple, Por confirmar o No cumple | R09, R10, R23, R26, R28 |
| `/expedientes/:id/aprobacion` | Paso 4 · aprobar o rechazar con motivo | R11, R12 |
| `/parametrizacion` | Rutas, tarifas e IVA; unidades con tracto, remolque, contenedor y fotos; choferes con datos personales y licencia; transportistas; documentos con archivo | R13–R15, R23, R25, R26, R28, R29, R31 |
| `/clientes`, `/clientes/:id` | Clientes: alta como prospecto, ficha con los 9 documentos del formato 4 y paso a Registrado | R30, R31 |
| `/accesos` | Usuarios, roles, permisos, asignación y auditoría | R16, R22 |

## Seguridad simulada

No hay contraseñas, JWT ni sesiones. En `/ingreso` se elige un usuario y uno de sus roles; la consola los guarda en `localStorage` y los manda en `X-User` y `X-Role`. El BFF aplica los permisos de ese rol y la API la separación de funciones. Sirve para validar el flujo, no para producción.

## Arrancar

Con `s2t-transporte-api` (puerto 3002) y `s2t-consola-bff` (puerto 3001) corriendo:

```bash
bun install
bun run dev        # http://localhost:5173, /api se reenvía a BFF_URL
```

| Variable | Uso |
| --- | --- |
| `BFF_URL` | A dónde reenvía Vite `/api` en desarrollo (por defecto `http://localhost:3001`) |
| `PORT` | Puerto de Vite (por defecto 5173) |

Usuarios de la semilla: Ing. Johann Benítez (Gerencia), Andrea Comercial (Comercial), Marco Coordinador (Operaciones) y Lucía Asistente (Comercial y Operaciones, para probar la separación de funciones).

## Scripts

| Script | Qué hace |
| --- | --- |
| `bun run dev` | Vite con recarga |
| `bun run build` | `tsc --noEmit` y build de producción |
| `bun test` | Pruebas unitarias de formato y exportación |
| `bun run e2e` | Recorre el flujo completo contra el BFF levantado |
| `bun run e2e:ui` | Playwright en Chromium: la solicitud de principio a fin, de la nueva solicitud a la aprobación o el rechazo (`e2e/solicitud.spec.ts`). Levanta su propio stack con una base nueva sembrada hoy (`e2e/pila.ts`, puertos 3102, 3101 y 5190; usa las carpetas hermanas de la API y el BFF). Con `WEB_URL` usa uno ya levantado. La primera vez: `bunx playwright install chromium` |
| `bun run lint` · `bun run typecheck` | Biome y `tsc --noEmit` |

## Versionado

SemVer con etiquetas `vX.Y.Z` y Conventional Commits. Ver [CHANGELOG.md](CHANGELOG.md).
