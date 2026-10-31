# Changelog

Formato de [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/); versiones con [SemVer](https://semver.org/lang/es/).

## [0.1.0] - 2026-10-30

### Añadido

- Ingreso simulado: elección de usuario y rol, enviados en `X-User` y `X-Role`.
- Tablero con conteo por estado, búsqueda, «Requiere atención», documentos por vencer y exportación a Excel (R01, R02, R21).
- Solicitud de cotización con cliente registrado o prospecto, canal y respaldo PDF/.eml (R03–R05).
- Expediente en cuatro pasos: solicitud, cotización con tarifa precargada, ajuste, recargos, ruta especial y valor manual con aprobación de Gerencia, envío, aceptación del cliente y vista para imprimir o guardar en PDF (R06–R08, R19, R20, R24); verificación de transportista (R09, R10, R23, R26); aprobación o rechazo con motivo y separación de funciones (R11, R12).
- Parametrización de rutas, tarifas e IVA, tipos de vehículo, unidades, choferes, transportistas, tipos de documento, documentos y reglas de calificación (R13–R15, R23, R25, R26).
- Usuarios, roles, catálogo de permisos, asignación con permisos efectivos y auditoría (R16, R22).
- Script e2e del flujo completo contra el BFF.
