# s2t-consola-web

Consola del personal interno (React 19 + Vite + TanStack Router/Query + Tailwind 4 + componentes estilo shadcn). El PRD está en `docs/prd-mvp.md`.

Los mockups de referencia están en `docs/mockups/` (ver su README.md).

- Solo habla con s2t-consola-bff por `/api` (proxy de Vite). Cliente en `src/api/cliente.ts`, tipos en `src/api/tipos.ts`.
- Mapas con Leaflet (`src/components/mapa`, carga diferida) y mosaicos de OpenStreetMap, lo único que se pide fuera del BFF; la búsqueda de lugares va por el BFF (`/api/geocodificacion`).
- Sesión con OAuth 2.0: `/ingreso` pide correo y contraseña a `/api/oauth/token`; el token de acceso viaja en `Authorization: Bearer` y se renueva solo con el de refresco (`src/api/cliente.ts`). Los tokens viven en `sessionStorage` (no hay «Recordarme»).
- Los botones se muestran según `useSesion().puede(...)` o las `acciones` que arma el BFF; el BFF y la API vuelven a validar.
- Los montos los calcula el back; aquí solo se formatean con `src/lib/formato.ts` (USD con dos decimales, fechas DD/MM/AAAA, hora de Ecuador). Lo que se escribe se normaliza con `aDecimal`.
- Valibot solo para formularios; las respuestas del BFF no se revalidan.
- Una pantalla por archivo en `src/routes` (rutas por archivos); componentes reutilizables en `src/components`, los de shadcn en `src/components/ui`.
- Commits con Conventional Commits; versión en `package.json` y etiqueta `vX.Y.Z`.
- Los formatos originales de la empresa están en `docs/formatos/` (Word, PDF y Excel). Para el MVP mandan: 2. Modelo cotización (R27), 4. Registro cliente (R30), 5. Registro conductor (R28), 5. Registro de vehículo (R29) y 6. Orden de cargue. Los demás son referencia de fases siguientes.
- Los requisitos R27–R31 (v1.1 del PRD) salen de esos formatos; al implementar una pantalla, compara sus campos con el formato.
- No incluir la línea `Co-Authored-By` de Claude ni ninguna otra atribución en commits ni PR: los mensajes llevan solo el Conventional Commit.
