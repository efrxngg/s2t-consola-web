# Changelog

Formato de [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/); versiones con [SemVer](https://semver.org/lang/es/).

## [0.3.0] - 2026-11-01

### Añadido

- Origen y destino con selector de localidades: búsqueda sin tildes, ciudad no catalogada como ruta especial, invertir origen y destino, rutas recientes del cliente y aviso con la ruta autorizada que los une (R03, R32).
- Dirección de entrega en la solicitud y en el expediente.
- Pestaña Localidades en Parametrización.

### Cambiado

- El servicio se deduce de los países de origen y destino.
- La cotización parte de la ruta autorizada de la solicitud; las demás se muestran con «Cambiar ruta».
- Las rutas autorizadas se arman con localidades (R13).
- PRD v1.2.

## [0.2.0] - 2026-10-31

### Añadido

- PRD v1.1 y formatos originales de la empresa en `docs/formatos/`.
- Cotización impresa según el formato 2: datos completos del cliente, descripción del servicio, condiciones comerciales, aceptación del cliente y «Elaborado por» con nombre y cargo; rubros sugeridos (cargue y descargue, custodia, otros servicios) al armar una cotización nueva (R27).
- Conductor auxiliar en la verificación y la aprobación cuando la regla lo exige; ficha del chofer con tipo de documento, fecha de nacimiento, dirección, teléfono, correo y país de la licencia (R28).
- Ficha de la unidad con tracto, remolque y contenedor por separado (R29).
- Pantalla de Clientes: listado, alta como prospecto, ficha con los 9 documentos, archivos y paso a Registrado (R30).
- Archivo PDF o imagen en los documentos de la flota y de clientes, y fotos de la unidad (R31).

### Corregido

- Los formularios de unidad, chofer y regla conservan la flota, el tipo y la clase elegidos aunque sus listas carguen después.

## [0.1.0] - 2026-10-30

### Añadido

- Ingreso simulado: elección de usuario y rol, enviados en `X-User` y `X-Role`.
- Tablero con conteo por estado, búsqueda, «Requiere atención», documentos por vencer y exportación a Excel (R01, R02, R21).
- Solicitud de cotización con cliente registrado o prospecto, canal y respaldo PDF/.eml (R03–R05).
- Expediente en cuatro pasos: solicitud, cotización con tarifa precargada, ajuste, recargos, ruta especial y valor manual con aprobación de Gerencia, envío, aceptación del cliente y vista para imprimir o guardar en PDF (R06–R08, R19, R20, R24); verificación de transportista (R09, R10, R23, R26); aprobación o rechazo con motivo y separación de funciones (R11, R12).
- Parametrización de rutas, tarifas e IVA, tipos de vehículo, unidades, choferes, transportistas, tipos de documento, documentos y reglas de calificación (R13–R15, R23, R25, R26).
- Usuarios, roles, catálogo de permisos, asignación con permisos efectivos y auditoría (R16, R22).
- Script e2e del flujo completo contra el BFF.
