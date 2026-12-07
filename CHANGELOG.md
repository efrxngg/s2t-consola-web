# Changelog

Formato de [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/); versiones con [SemVer](https://semver.org/lang/es/).

## [0.26.0] - 2026-12-06

### Añadido

- Pantalla de inicio de sesión con OAuth 2.0 (correo, contraseña con Mostrar/Ocultar, selector de rol cuando el usuario tiene varios y aviso en «¿Olvidaste tu contraseña?»), con validación en el formulario.
- Botón «Cerrar sesión», que revoca el refresco en el servidor.
- Sesión con tokens en `sessionStorage`: se renueva 30 s antes de vencer y al recibir un 401, con una sola renovación a la vez; un fallo de red no cierra la sesión.
- Contraseña temporal al crear usuarios y diálogo «Restablecer contraseña» en Seguridad.
- Pruebas: `e2e/ingreso.spec.ts` (13 casos) y `src/api/cliente.test.ts`.

### Cambiado

- Las pruebas e2e entran por la pantalla de inicio de sesión o con tokens Bearer; el usuario de Gerencia es `gerencia@transbolivariana.test`.
- Se elimina el selector de usuarios simulado.

## [0.25.2] - 2026-12-05

### Añadido

- Pruebas en el navegador del expediente completo (`e2e/flujo-completo.spec.ts`): Comercial registra la solicitud, la cotiza, la envía y adjunta la aceptación; Operaciones verifica la unidad y el chofer; Gerencia aprueba.
- Pruebas de la cotización (`e2e/cotizacion.spec.ts`): rubros, recargo de la forma de pago, vigencia, vista previa, envío y aceptación; valor manual que aprueba Gerencia; ruta especial que propone Operaciones.
- `bun run e2e` corre las pruebas de Playwright y `bun run e2e:ui` abre su modo UI.
- Las pruebas corren en paralelo con los workers que admite la máquina; `E2E_PUERTO_API`, `E2E_PUERTO_BFF` y `E2E_PUERTO_WEB` cambian los puertos del stack de pruebas y `E2E_LENTO` las ejecuta despacio para mirarlas.

### Cambiado

- `bun run e2e` ya no ejecuta `e2e/flujo.ts` (sigue disponible con `bun e2e/flujo.ts`).

## [0.25.1] - 2026-12-05

### Corregido

- Los campos numéricos no dejan escribir letras: las cantidades enteras admiten solo dígitos; montos y medidas, dígitos, punto y coma (latitud y longitud, también el signo menos); los teléfonos, dígitos, espacio y + - ( ). Lo pegado se limpia.
- Ficha de la unidad: año, tara del contenedor, capacidad y volumen se tratan como números (los años, hasta 4 cifras).

## [0.25.0] - 2026-12-05

### Añadido

- Validaciones lógicas en todos los formularios, con los mismos mensajes que la API: cédula ecuatoriana con dígito verificador, RUC e identificación tributaria, teléfono, nombres sin números, fechas reales, placa según el país, año, VIN y contenedor, edad y experiencia del chofer, rangos de cantidades y porcentajes, motivos con al menos 5 caracteres.
- Nueva solicitud: origen y destino distintos; la fecha de cargue no puede estar en el pasado ni a más de un año (al editar, solo si se cambia).
- Pruebas en el navegador con Playwright (`bun run e2e:ui`): la solicitud de principio a fin, desde la nueva solicitud hasta la aprobación o el rechazo, con su propio stack y una base nueva.

### Cambiado

- Los formularios muestran todos los errores a la vez, no solo el primero.

### Corregido

- «3.100» se lee como 3100 (punto de millar); los números mal agrupados («2.743.39», «1,830.00») se rechazan en lugar de adivinarse.
- Al guardar la edición de una solicitud, el expediente muestra los datos corregidos sin recargar.
- El mapa lleva su etiqueta accesible («Mapa de …»).

## [0.24.1] - 2026-11-02

### Cambiado

- Cotización: «Forma de pago (obligatoria)» avisa mientras no se elija y «Enviar al cliente» queda deshabilitado hasta elegirla.

## [0.24.0] - 2026-11-02

### Añadido

- Parametrización → Condiciones comerciales: formas de pago (plazo, recargo, código SRI) y vigencia de las ofertas.
- Ficha del cliente: «Crédito autorizado» (lo marca Gerencia).
- Rutas: formas de pago admitidas.

### Cambiado

- Cotización: la forma de pago se elige del catálogo (las no autorizadas dicen «requiere aprobación» y el motivo); el recargo financiero aparece en el detalle y en la vista PDF; la vigencia muestra su tope y las sugerencias lo respetan; el tránsito es de solo lectura.

## [0.23.0] - 2026-11-02

### Añadido

- Localidades con etiquetas: en el formulario se escriben (Enter o coma) o se eligen de las sugeridas (las ya usadas y las habituales: hotel, gasolinera, restaurante, parqueadero, taller mecánico, báscula, aduana, bodega). La tabla las muestra bajo el nombre, se filtran por etiqueta y la búsqueda las encuentra.
- Al elegir una localidad o una parada, la lista y el mapa muestran sus etiquetas.

## [0.22.1] - 2026-11-02

### Corregido

- Al proponer el recorrido de una ruta especial, si el origen o el destino de la cotización es una ciudad no catalogada (elegida en el mapa en la solicitud), junto al campo se ofrece «Agregar al catálogo» con su punto y provincia, en vez del error «Elija el destino de la lista de localidades».

## [0.22.0] - 2026-11-02

### Cambiado

- Ruta especial: Operaciones define el recorrido, el equipo y el flete desde la cotización («Definir recorrido…»); los valores pasan solos a la cotización y Comercial los ve sin poder cambiarlos. Gerencia ve el recorrido propuesto (con mapa), lo aprueba eligiendo cuánto vale o lo devuelve con una nota.
- Tablero: «Ruta especial: Operaciones debe definir el recorrido» y «Recorrido propuesto por Operaciones: pendiente de aprobación de Gerencia».

## [0.21.0] - 2026-11-02

### Añadido

- «Aprobar con recorrido…» en la ruta especial: Gerencia define origen, destino, paradas, frontera y tránsito, y elige si vale solo para esa cotización (recomendado), por rango de fechas o sin vencimiento. Si una ciudad cotizada no está en el catálogo, se agrega desde ahí con su punto y su provincia.
- Rutas: vigencia opcional (desde y hasta) y marcas «Solo EXP-…», «Vence el …», «Venció el …» o «Desde el …».

## [0.20.0] - 2026-11-02

### Añadido

- La ciudad no catalogada elegida en el mapa conserva su punto: se guarda con la solicitud, se ve en «Ver en el mapa» y la ayuda dice «ubicada en el mapa».
- En la ruta especial de la cotización, origen y destino también se eligen en el mapa.
- «Ver en el mapa» en la ruta cotizada: muestra los puntos tal como se cotizaron.

## [0.19.0] - 2026-11-02

### Añadido

- «Elegir en el mapa»: si la ciudad no está en el catálogo (p. ej. Guaranda), «Buscar en el mapa (OpenStreetMap)» o Enter la busca; al elegir un resultado el mapa se acerca y se puede usar como ciudad no catalogada («Guaranda, Ecuador») o agregarla al catálogo.

### Corregido

- El botón para usar un punto del mapa dice ciudad y país, y no se confunde con el de usar el texto escrito.

## [0.18.0] - 2026-11-02

### Añadido

- Rutas: la preferida entre las mismas ciudades lleva la marca «Preferida» y la estrella ★ la cambia.
- Cotización: si hay varias rutas autorizadas entre el origen y el destino, se comparan lado a lado (paradas, tránsito, distancia y tarifa del tipo de vehículo) y se elige una; «Otras rutas del servicio» muestra el resto.
- La cotización muestra el error del cálculo (por ejemplo, servicio distinto al de la solicitud, con enlace a la solicitud).

### Corregido

- Solicitud: el servicio sale de los países también con una ciudad no catalogada escrita como «Ciudad, País». Ya no se marca «Internacional» por defecto: si no se reconoce un país, hay que elegirlo.

## [0.17.0] - 2026-11-02

### Añadido

- Condiciones comerciales con sugerencias de un clic: vigencia y forma de pago de la última cotización al cliente (con «Usar las mismas condiciones»), valores habituales (8, 15 o 30 días; contado, crédito 15 o 30 días, 50 % anticipo) y el tránsito de la ruta autorizada.

## [0.16.0] - 2026-11-02

### Añadido

- En «Elegir en el mapa», un clic en cualquier lugar del mapa marca el punto y muestra qué ciudad es: si ya está en el catálogo se ofrece esa; si no, se puede usar como ciudad no catalogada (ruta especial) o, en Rutas, agregarla al catálogo con provincia, país y coordenadas ya llenos.

### Corregido

- Un clic en un punto del catálogo ya no dispara también el clic libre, y el punto marcado no cambia el encuadre del mapa.

## [0.15.1] - 2026-11-02

### Corregido

- Con una ciudad ya elegida, el ícono de ubicación abría el mapa de la ruta y no dejaba cambiarla sin limpiar el campo. Ahora abre «Cambiar origen/destino en el mapa» con la actual marcada como «Actual»; un clic en otra (o Enter con el buscador) la reemplaza. El mapa de la ruta se sigue abriendo con «Ver en el mapa».

## [0.15.0] - 2026-11-02

### Cambiado

- «Usuarios y roles» se llama «Seguridad» en el menú superior y en su página, que agrupa usuarios, roles, permisos, asignación de roles y la auditoría de todo el sistema. Los avisos de Parametrización que la mencionan dicen «Seguridad → Roles» y «Seguridad → Auditoría».
- Sale la miga de pan «Parametrización / …»: Seguridad es una sección propia del menú.

## [0.14.0] - 2026-11-02

### Cambiado

- Las acciones de cada fila (editar, documentos, fotos, calificar, activar o desactivar) son íconos con su nombre al pasar el mouse; la columna Acciones ocupa menos de la mitad.
- Los encabezados largos de las tablas pasan a dos renglones en vez de ensanchar la tabla.
- En Localidades, Rutas y Clases de carga el aviso «Dónde se usan» va debajo de la tabla.

### Corregido

- Varias tablas de Parametrización (Transportistas, Unidades, Choferes, Localidades, Rutas) se desplazaban de lado y cortaban la primera columna; ahora caben en el ancho de la sección.

## [0.13.1] - 2026-11-02

### Corregido

- La última columna de las tablas (Editar, Desactivar, Documentos, Calificar) aparecía sin encabezado: «Acciones» solo lo leían los lectores de pantalla. Ahora se ve en las tablas de Parametrización, Usuarios, Roles y la ficha del cliente.

### Cambiado

- En Vehículos, Unidades es la primera pestaña, antes de Tipos de vehículo y Documentos requeridos.

## [0.13.0] - 2026-11-02

### Cambiado

- Las secciones de Parametrización que agrupan varias tablas las muestran como pestañas superiores: Tarifas e IVA (Tarifas, IVA), Transportistas (Transportistas, Documentos requeridos), Vehículos (Tipos de vehículo, Unidades, Documentos requeridos) y Choferes (Choferes, Reglas de calificación, Documentos requeridos). La pestaña elegida queda en la dirección con `?sub=`.

## [0.12.0] - 2026-11-02

### Añadido

- Localidades con filtros (búsqueda sin tildes, tipo, país, estado y ubicación en el mapa) y paginación en el servidor.
- Componente de paginación reutilizable con total, filas por página y navegación por número.

## [0.11.0] - 2026-11-02

### Añadido

- Parametrización: secciones Clases de carga (alta, nombre y desactivación), Documentos de cliente y Auditoría (R15, R26).
- Auditoría con filtros por dominio, registro, usuario y fecha y un diálogo con el registro antes y después campo por campo, resaltando lo que cambió (R22).
- Cada sección que el rol solo puede consultar avisa qué permiso falta para editarla.

### Cambiado

- Usuarios y roles → Auditoría junta los dominios de parámetros y expedientes.
- Las clases de carga desactivadas dejan de ofrecerse en la solicitud, los tipos de vehículo y las reglas, salvo la que ya estaba elegida.
- PRD v1.6.

## [0.10.0] - 2026-11-02

### Añadido

- Buscador en «Elegir en el mapa»: filtra los puntos del mapa y lo acerca a los que coinciden, lista los resultados (incluidas las localidades sin ubicación) y Enter elige el primero. Sin resultados, ofrece usar el texto como ciudad no catalogada o agregarla al catálogo, según la pantalla.
- Botón ✕ para limpiar el origen y el destino (y los campos de localidad de las rutas) sin perder el foco.

### Corregido

- Con pocos resultados en el mapa, sus nombres no quedaban visibles: Leaflet no cambia un rótulo ya creado de flotante a fijo.

## [0.9.0] - 2026-11-02

### Añadido

- Elegir en el mapa: sin ciudad elegida, el ícono de ubicación del origen, el destino (en la solicitud) o una parada (en las rutas) abre el mapa del catálogo y un clic en un punto la elige.
- El mapa de la ruta distingue el origen (pin verde «O»), el destino (pin rojo «D») y las paradas numeradas en orden, en ámbar si son paso de frontera; cada rótulo dice su papel y una leyenda explica los marcadores.
- Debajo del mapa, el recorrido completo con los mismos marcadores.

## [0.8.2] - 2026-11-02

### Corregido

- En la solicitud, el ícono de ubicación del origen y el destino no abría el mapa: era solo decorativo. Ahora es un botón cuando la ciudad elegida tiene coordenadas.
- El mapa abierto con un solo extremo elegido muestra esa ciudad y pide el otro, en vez de un título incompleto.

## [0.8.1] - 2026-11-02

### Corregido

- «Buscar en el mapa» quedaba desactivado sin explicación mientras el nombre de la localidad estaba vacío. Ahora tiene su propio campo de búsqueda (se llena con nombre, provincia y país), Enter busca sin guardar el formulario, un aviso pide el texto si falta y el primer lugar encontrado queda marcado en el mapa.

## [0.8.0] - 2026-11-02

### Añadido

- Mapa con Leaflet y OpenStreetMap, de carga diferida.
- Al crear o editar una localidad: buscarla en el mapa, marcar el punto con un clic o escribir latitud y longitud; la lista de localidades muestra la ubicación (R32).
- En la solicitud, «Ver en el mapa» bajo el origen o el destino muestra el recorrido con las paradas y el paso de frontera de la ruta autorizada.

### Cambiado

- PRD v1.5.

## [0.7.0] - 2026-11-02

### Añadido

- La pestaña Permisos permite agregar permisos propios, editar sus textos y desactivarlos o reactivarlos con motivo; muestra si cada uno es del sistema o propio y su estado (R16).

### Cambiado

- En el editor de roles, un permiso desactivado aparece marcado: se puede quitar del rol, pero no marcar.
- PRD v1.4.

## [0.6.0] - 2026-11-02

### Cambiado

- Las secciones van en el orden en que se configuran. Parametrización: Localidades, Rutas, Tarifas e IVA; Transportistas, Vehículos, Choferes.
- Usuarios y roles usa el mismo menú lateral que Parametrización: Permisos y Roles; Usuarios y Asignación de roles; Auditoría.

### Corregido

- En el teléfono, Usuarios, Asignación de roles y la solicitud ya no ensanchan la página.

## [0.5.0] - 2026-11-02

### Cambiado

- Parametrización con menú lateral izquierdo agrupado en «Rutas y tarifas» (rutas, localidades, tarifas e IVA) y «Flota» (vehículos, choferes, transportistas); en el teléfono es una fila deslizable que muestra la sección activa.

### Corregido

- En el teléfono las tablas ya no ensanchan la página en Parametrización, el tablero, el expediente y la ficha del cliente.

## [0.4.0] - 2026-11-02

### Añadido

- Editor de paradas de la ruta: recorrido numerado con origen, paradas que se suben, bajan o quitan, y destino, elegidos del catálogo (R13).
- «Agregar al catálogo» en el buscador de localidades al armar una ruta (R32).
- Tipo de localidad (ciudad o paso de frontera) en la pestaña Localidades.

### Cambiado

- La frontera de la ruta se muestra según sus paradas; se avisa si una ruta internacional no tiene paso de frontera.
- El paso de frontera de la ruta especial se elige del catálogo.
- La lista de ciudades se abre al hacer clic o escribir, no al recibir el foco.
- PRD v1.3.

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
