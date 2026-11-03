// Formas de las respuestas del BFF (ver contract/openapi.yaml de s2t-transporte-api).

export type Estado = "SOLICITADO" | "COTIZADO" | "APROBADO" | "RECHAZADO";
export type Servicio = "NACIONAL" | "INTERNACIONAL";
export type Resultado = "CUMPLE" | "POR_CONFIRMAR" | "NO_CUMPLE";
export type UsuarioRef = { id: number; nombre: string; cargo?: string } | null;

export type Sesion = {
  usuario: { id: number; nombre: string; cargo: string; correo: string };
  rol: { id: number; codigo: string; nombre: string };
  permisos: string[];
};

export type UsuarioIngreso = {
  id: number;
  nombre: string;
  cargo: string;
  roles: { id: number; codigo: string; nombre: string }[];
};

export type Cliente = {
  id: number;
  razonSocial: string;
  identificacion: string;
  direccion: string | null;
  contacto: string | null;
  telefono: string | null;
  correo: string | null;
  estado: "PROSPECTO" | "REGISTRADO";
  /** Condiciones de pago a crédito que Gerencia le autorizó (las de contado valen siempre). */
  condicionesPagoIds: number[];
};

/** Forma de pago del catálogo: el plazo que se ofrece al cliente. */
export type CondicionPago = {
  id: number;
  nombre: string;
  /** Días de crédito; 0 = contado o anticipo. */
  dias: number;
  recargoPorcentaje: string | null;
  codigoSri: string | null;
  activo: boolean;
  motivoEstado: string | null;
};

/** Vigencia de las ofertas que fija Gerencia, en días. */
export type AjustesOferta = { vigenciaPorDefecto: number; vigenciaMaxima: number };

/** Ciudad o paso de frontera del catálogo; la pareja origen → destino define la ruta autorizada. */
export type Localidad = {
  id: number;
  ciudad: string;
  provincia: string;
  pais: string;
  tipo: "CIUDAD" | "FRONTERA";
  // Grados decimales (OpenStreetMap); null = sin ubicar en el mapa
  latitud: number | null;
  longitud: number | null;
  activo: boolean;
  motivoEstado: string | null;
  /** Qué hay en el lugar: «Hotel», «Gasolinera»… */
  etiquetas: string[];
};

export type Solicitud = {
  canal: "CORREO" | "TELEFONO" | "WHATSAPP" | "PORTAL";
  servicio: Servicio;
  // null = ciudad escrita que no está en el catálogo
  origenId: number | null;
  origen: string;
  destinoId: number | null;
  destino: string;
  // Ubicación de cada extremo al registrar: del catálogo o del punto elegido en el mapa.
  origenLatitud: number | null;
  origenLongitud: number | null;
  destinoLatitud: number | null;
  destinoLongitud: number | null;
  exportador: string | null;
  direccionCargue: string | null;
  direccionEntrega: string | null;
  fechaCargue: string;
  tipoCarga: string;
  claseCarga: string;
  pesoKg: string;
  volumenM3: string;
  bultos: string | null;
  valorMercancia: string | null;
  requiereCustodia: boolean;
  condiciones: string | null;
  clienteId: number;
};

/** Un punto del recorrido cotizado, con su ubicación si se conocía al cotizar. */
export type PuntoRuta = { nombre: string; latitud: number | null; longitud: number | null };

export type RutaCotizada = {
  rutaId: number | null;
  nombre: string;
  tramos: string[];
  // Los tramos con sus coordenadas al cotizar; las cotizaciones anteriores no los tienen.
  puntos?: PuntoRuta[];
  servicio: Servicio;
  frontera: string | null;
  distanciaKm: number | null;
  especial: boolean;
};

export type LineaCotizacion = { descripcion: string; cantidad: string; valorUnitario: string; total: string };

export type Cotizacion = {
  id: number;
  numero: string;
  estado: "BORRADOR" | "ENVIADA" | "ACEPTADA";
  ruta: RutaCotizada;
  tipoVehiculoId: number;
  tipoVehiculoNombre: string;
  tarifaId: number | null;
  valorPropuesto: string | null;
  valorAjustado: string | null;
  valorManual: boolean;
  aprobacionManual: "PENDIENTE" | "APROBADO" | "RECHAZADO" | null;
  aprobacionManualPor: UsuarioRef;
  aprobacionManualEn: string | null;
  aprobacionManualNota: string | null;
  condicionPagoId: number | null;
  recargoPorcentaje: string | null;
  recargo: string | null;
  /** Por qué la forma de pago pasó por Gerencia; null = estaba dentro de lo autorizado. */
  excepcionPago: string | null;
  // Ruta especial: el recorrido que propuso Operaciones y, si Gerencia lo devolvió, por qué.
  recorridoPropuesto: RecorridoPropuesto | null;
  recorridoPropuestoPor: UsuarioRef;
  recorridoPropuestoEn: string | null;
  recorridoDevueltoNota: string | null;
  recorridoDevueltoPor: UsuarioRef;
  recorridoDevueltoEn: string | null;
  ivaPorcentaje: string | null;
  subtotal: string | null;
  iva: string | null;
  total: string | null;
  vigenciaDias: number | null;
  formaPago: string | null;
  transitoDias: number | null;
  lineas: LineaCotizacion[];
  creadoPor: UsuarioRef;
  enviadaPor: UsuarioRef;
  enviadaEn: string | null;
  aceptadaPor: UsuarioRef;
  aceptadaEn: string | null;
};

/** Recorrido que Operaciones propone para una ruta especial, tal como se vio al proponerlo. */
export type RecorridoPropuesto = {
  datos: {
    origenId: number;
    destinoId: number;
    intermedioIds: number[];
    operacion: "PROPIA" | "SUBCONTRATADA" | "MIXTA";
    distanciaKm: number | null;
    transitoDias: number | null;
    paradas: number | null;
    condicionesPagoIds?: number[];
  };
  nombre: string;
  tramos: string[];
  puntos: PuntoRuta[];
  servicio: Servicio;
  frontera: string | null;
  // El equipo y el flete también los define Operaciones.
  tipoVehiculoId: number;
  tipoVehiculoNombre: string;
  valorFlete: string;
};

export type Acciones = {
  editarSolicitud: boolean;
  adjuntar: boolean;
  cotizar: boolean;
  ajustarValor: boolean;
  decidirValorManual: boolean;
  /** Operaciones define el recorrido de la ruta especial. */
  proponerRecorrido: boolean;
  /** Gerencia devuelve el recorrido propuesto a Operaciones. */
  devolverRecorrido: boolean;
  /** Gerencia aprueba el recorrido que propuso otra persona. */
  aprobarRecorrido: boolean;
  enviarCotizacion: boolean;
  registrarAceptacion: boolean;
  verVerificacion: boolean;
  verificar: boolean;
  aprobar: boolean;
  rechazar: boolean;
  bloqueadoPorSeparacion: boolean;
};

export type Criterio = { resultado: Resultado | "NO_APLICA"; detalle: string };
export type Flota = { tipo: "PROPIO" | "TERCERO"; razonSocial: string; estado: string } | null;

export type UnidadEvaluada = {
  unidadId: number;
  placaTracto: string;
  placaRemolque: string | null;
  descripcion: string;
  habilitacionCan: string | null;
  flota: Flota;
  criterios: Record<
    | "transportista"
    | "capacidad"
    | "volumen"
    | "carroceria"
    | "claseCarga"
    | "habilitacion"
    | "documentos"
    | "disponibilidad",
    Criterio
  >;
  resultado: Resultado;
  seleccionable: boolean;
};

export type ChoferEvaluado = {
  choferId: number;
  nombre: string;
  documento: string;
  licenciaNumero: string | null;
  licenciaCategoria: string | null;
  flota: Flota;
  criterios: Record<
    "transportista" | "licencia" | "vigencia" | "basc" | "experiencia" | "documentos" | "disponibilidad",
    Criterio
  >;
  resultado: Resultado;
  seleccionable: boolean;
};

export type Requisitos = {
  pesoKg: string;
  volumenM3: string;
  claseCarga: string;
  carroceria: string | null;
  tipoVehiculo: string | null;
  internacional: boolean;
  fechaCargue: string;
  licenciaMinima: string | null;
  /** Horas de tránsito desde las que la regla exige conductor auxiliar (R28). */
  auxiliarDesdeHoras: number | null;
  requiereAuxiliar: boolean;
};

export type Asignacion = {
  unidadId: number;
  choferId: number;
  resultadoUnidad: Resultado;
  resultadoChofer: Resultado;
  auxiliarId: number | null;
  resultadoAuxiliar: Resultado | null;
  detalle: { requisitos: Requisitos; unidad: UnidadEvaluada; chofer: ChoferEvaluado; auxiliar?: ChoferEvaluado | null };
  verificadoPor: UsuarioRef;
  verificadoEn: string;
};

export type Adjunto = {
  id: number;
  tipo: "SOLICITUD" | "ACEPTACION";
  nombreArchivo: string;
  mime: string;
  tamano: number;
  subidoPor: UsuarioRef;
  subidoEn: string;
};

export type Expediente = {
  id: number;
  numero: string;
  estado: Estado;
  abiertoEn: string;
  actualizadoEn: string;
  creadoPor: UsuarioRef;
  motivoRechazo: string | null;
  decididoPor: UsuarioRef;
  decididoEn: string | null;
  cliente: Cliente;
  solicitud: Solicitud;
  rutaSugerida: RutaSugerida | null;
  cotizacion: Cotizacion | null;
  asignacion: Asignacion | null;
  adjuntos: Adjunto[];
  acciones: Acciones;
};

export type Verificacion = {
  expediente: { id: number; numero: string; estado: Estado };
  requisitos: Requisitos;
  unidades: UnidadEvaluada[];
  choferes: ChoferEvaluado[];
  asignacion: {
    unidadId: number;
    choferId: number;
    auxiliarId: number | null;
    resultadoUnidad: Resultado;
    resultadoChofer: Resultado;
    resultadoAuxiliar: Resultado | null;
  } | null;
};

export type FilaTablero = {
  id: number;
  numero: string;
  estado: Estado;
  abiertoEn: string;
  fechaCargue: string;
  creadoPor: { id: number; nombre: string };
  cliente: { id: number; razonSocial: string; estado: string };
  servicio: Servicio;
  ruta: string;
  rutaEspecial: boolean;
  tipoCarga: string;
  pesoKg: string;
  cotizacion: {
    numero: string;
    estado: string;
    total: string | null;
    aprobacionManual: string | null;
    /** Ruta especial: SIN recorrido, PROPUESTO a Gerencia o DEVUELTO a Operaciones. */
    recorrido: "SIN" | "PROPUESTO" | "DEVUELTO" | null;
  } | null;
  verificacion: {
    unidad: string | null;
    remolque: string | null;
    chofer: string | null;
    resultadoUnidad: Resultado;
    resultadoChofer: Resultado;
  } | null;
};

export type DocumentoPorVencer = {
  documentoId: number;
  tipo: string;
  numero: string | null;
  vence: string;
  estado: "POR_VENCER" | "VENCIDO";
  titular: { clase: "UNIDAD" | "CHOFER" | "TRANSPORTISTA"; id: number; nombre: string };
};

export type Tablero = {
  conteos: Record<Estado, number>;
  total: number;
  expedientes: FilaTablero[];
  atencion: {
    porVerificar: FilaTablero[];
    porAprobar: FilaTablero[];
    valoresManuales: FilaTablero[];
    recorridosPorDefinir: FilaTablero[];
    documentosPorVencer: DocumentoPorVencer[];
  };
  alcance: "TODO" | "PROPIO";
  acciones: { crearSolicitud: boolean };
};

/** Ruta autorizada activa entre las localidades de la solicitud. */
export type RutaSugerida = {
  id: number;
  nombre: string;
  origenId: number | null;
  intermedioIds: number[];
  destinoId: number | null;
  tramos: string[];
  servicio: Servicio;
  frontera: string | null;
  distanciaKm: number | null;
  transitoDias: number | null;
};

/** Condiciones de la última cotización al cliente, para sugerirlas en la siguiente. */
export type UltimasCondiciones = {
  numero: string;
  estado: "BORRADOR" | "ENVIADA" | "ACEPTADA";
  vigenciaDias: number | null;
  condicionPagoId: number | null;
  formaPago: string | null;
  transitoDias: number | null;
  fecha: string;
};

export type RutaReciente = {
  origenId: number;
  origen: string;
  destinoId: number;
  destino: string;
  servicio: Servicio;
};

export type Ruta = {
  id: number;
  nombre: string;
  origenId: number | null;
  destinoId: number | null;
  origen: string;
  destino: string;
  // Paradas intermedias en orden; tramos trae los nombres de toda la ruta.
  intermedioIds: number[];
  tramos: string[];
  servicio: Servicio;
  frontera: string | null;
  operacion: "PROPIA" | "SUBCONTRATADA" | "MIXTA";
  distanciaKm: number | null;
  transitoDias: number | null;
  paradas: number | null;
  /** Entre el mismo origen y destino puede haber varias rutas; la preferida es la que se sugiere. */
  preferida: boolean;
  // Vigencia AAAA-MM-DD: fuera de ella no se cotiza. Sin fechas, no vence.
  vigenciaDesde: string | null;
  vigenciaHasta: string | null;
  // Recorrido de un solo uso: solo vale para el expediente cuya ruta especial lo originó.
  expedienteId: number | null;
  expedienteNumero: string | null;
  /** Condiciones de pago con que la ruta es viable; vacía = todas. */
  condicionesPagoIds: number[];
  activo: boolean;
  motivoEstado: string | null;
};

/** Ruta activa entre el origen y el destino de la solicitud, con la tarifa vigente del tipo elegido. */
export type RutaAlternativa = Ruta & { tarifa: { valor: string; vigenciaHasta: string | null } | null };

export type TipoVehiculo = {
  id: number;
  nombre: string;
  carroceria: string;
  capacidadKg: string | null;
  volumenM3: string | null;
  clasesPermitidas: string[];
  habilitableInternacional: boolean;
  activo: boolean;
};

export type ClaseCarga = { codigo: string; nombre: string; activo: boolean; motivoEstado: string | null };

/** Clases que se ofrecen para elegir: las activas y la que ya estaba elegida aunque se haya desactivado. */
export const clasesParaElegir = (clases: ClaseCarga[] | undefined, elegidas: (string | null | undefined)[] = []) =>
  (clases ?? []).filter((c) => c.activo || elegidas.includes(c.codigo));

export type CalculoCotizacion = {
  ruta: RutaCotizada;
  tipoVehiculo: { id: number; nombre: string; carroceria: string };
  tarifaId: number | null;
  valorPropuesto: string | null;
  valorAjustado: string | null;
  valorManual: boolean;
  requiereAprobacion: boolean;
  calculo: {
    flete: string | null;
    lineas: LineaCotizacion[];
    recargo: string | null;
    subtotal: string | null;
    ivaPorcentaje: string | null;
    iva: string | null;
    total: string | null;
  };
  transitoDias: number | null;
  condicionPago: { id: number; nombre: string; recargoPorcentaje: string | null } | null;
  /** Por qué la forma de pago necesita la aprobación de Gerencia; null = está permitida. */
  excepcionPago: string | null;
  /** Formas de pago que se pueden ofrecer y si están dentro de lo autorizado. */
  opcionesPago: {
    id: number;
    nombre: string;
    dias: number;
    recargoPorcentaje: string | null;
    permitida: boolean;
    motivo: string | null;
  }[];
  /** Vigencia sugerida y máxima de la oferta, y de dónde sale el tope. */
  vigencia: { porDefecto: number; maxima: number; motivo: string };
  faltantes: string[];
};
