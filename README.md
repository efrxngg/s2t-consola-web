# s2t-consola-web

Consola del personal interno (Comercial, Operaciones y Gerencia) del MVP del Módulo de Transporte SCRUM2TRANS. Solo habla con `s2t-consola-bff` por `/api`.

- PRD: [docs/prd-mvp.md](docs/prd-mvp.md)
- Mockups de referencia: [docs/mockups/](docs/mockups/README.md)
- Formatos originales de la empresa: [docs/formatos/](docs/formatos/)

## Pantallas

| Ruta | Pantalla | Requisitos |
| --- | --- | --- |
| `/ingreso` | Iniciar sesión con correo y contraseña (OAuth 2.0) | — |
| `/` | Tablero: conteo por estado, búsqueda, «Requiere atención», documentos por vencer, exportar a Excel | R01, R02, R21 |
| `/solicitudes/nueva` | Solicitud de cotización con cliente registrado o prospecto y respaldo PDF/.eml | R03, R04, R05 |
| `/expedientes/:id` | Paso 1 · solicitud, cliente y respaldos | R03–R05 |
| `/expedientes/:id/cotizacion` | Paso 2 · ruta autorizada, tipo de vehículo, tarifa, ajuste, rubros del formato 2, valor manual, envío, aceptación e impresión según el formato 2 | R06–R08, R19, R20, R24, R27 |
| `/expedientes/:id/verificacion` | Paso 3 · unidades, chofer y auxiliar: Cumple, Por confirmar o No cumple | R09, R10, R23, R26, R28 |
| `/expedientes/:id/aprobacion` | Paso 4 · aprobar o rechazar con motivo | R11, R12 |
| `/parametrizacion` | Rutas, tarifas e IVA; unidades con tracto, remolque, contenedor y fotos; choferes con datos personales y licencia; transportistas; documentos con archivo | R13–R15, R23, R25, R26, R28, R29, R31 |
| `/clientes`, `/clientes/:id` | Clientes: alta como prospecto, ficha con los 9 documentos del formato 4 y paso a Registrado | R30, R31 |
| `/accesos` | Usuarios, roles, permisos, asignación y auditoría | R16, R22 |

## Inicio de sesión

`/ingreso` pide correo y contraseña y llama a `POST /api/oauth/token` (OAuth 2.0, grant `password`); si el usuario tiene varios roles, pide elegir uno. El token de acceso (JWT de 15 minutos) viaja en `Authorization: Bearer`; la consola lo renueva sola con el token de refresco, que rota en cada uso, y vuelve a `/ingreso` si la sesión terminó. Los tokens se guardan en `sessionStorage`: se pierden al cerrar la pestaña. «Cerrar sesión» revoca el refresco. Quien administra usuarios (Seguridad) pone la contraseña al crearlos y la restablece; no hay recuperación por correo. Usuarios de la semilla (solo desarrollo): `gerencia@`, `comercial@`, `operaciones@` y `asistente@transbolivariana.test`, contraseña `Transporte2026`.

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
| `bun run e2e` | Playwright en Chromium: el expediente completo con los tres roles, de la nueva solicitud a la cotización, la aceptación del cliente, la verificación y la aprobación (`e2e/flujo-completo.spec.ts`); la solicitud de principio a fin, de la nueva solicitud a la aprobación o el rechazo (`e2e/solicitud.spec.ts`), y la cotización completa: con tarifa, con valor manual que aprueba Gerencia y con ruta especial, hasta el envío y la aceptación del cliente (`e2e/cotizacion.spec.ts`). Levanta su propio stack con una base nueva sembrada hoy (`e2e/pila.ts`, puertos 3102, 3101 y 5190; usa las carpetas hermanas de la API y el BFF). `E2E_PUERTO_API`, `E2E_PUERTO_BFF` y `E2E_PUERTO_WEB` cambian los puertos, p. ej. para correr `bun run e2e` con el modo UI abierto. Para mirar una prueba en el navegador y despacio: `E2E_LENTO=600 bunx playwright test e2e/flujo-completo.spec.ts --headed`. Corren en paralelo: los workers salen de la máquina (la mitad de los núcleos, uno por cada 700 MB libres); `bun run e2e -- --workers=1` los fija. Con `WEB_URL` usa uno ya levantado. La primera vez: `bunx playwright install chromium` |
| `bun run e2e:ui` | Las mismas pruebas en el modo UI de Playwright: se eligen, se miran paso a paso y se vuelven a correr al guardar |
| `bun run lint` · `bun run typecheck` | Biome y `tsc --noEmit` |

## Versionado

SemVer con etiquetas `vX.Y.Z` y Conventional Commits. Ver [CHANGELOG.md](CHANGELOG.md).
