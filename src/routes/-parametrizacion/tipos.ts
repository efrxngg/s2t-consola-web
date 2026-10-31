// Formas de las respuestas de parametrización que devuelve el BFF (ver contract/openapi.yaml de la API).

export type Desactivable = { activo: boolean; motivoEstado: string | null };

export type ResumenDocumentos = "VIGENTES" | "POR_REVISAR" | "VENCIDOS";
export type EstadoDocumento = "VIGENTE" | "POR_VENCER" | "VENCIDO" | "FALTANTE" | "SIN_FECHA";
export type EstadoCalificacion = "EN_CALIFICACION" | "APROBADO" | "SUSPENDIDO";
export type AplicaA = "UNIDAD" | "CHOFER" | "TRANSPORTISTA";

export type FlotaRef = { id: number; razonSocial: string; tipo: "PROPIO" | "TERCERO"; estado: EstadoCalificacion };

export type Transportista = Desactivable & {
  id: number;
  tipo: "PROPIO" | "TERCERO";
  razonSocial: string;
  ruc: string | null;
  permisoOperacion: string | null;
  poliza: string | null;
  estado: EstadoCalificacion;
  documentos: ResumenDocumentos;
};

export type Unidad = Desactivable & {
  id: number;
  placaTracto: string;
  placaRemolque: string | null;
  marca: string | null;
  anio: string | null;
  tipoVehiculoId: number | null;
  transportistaId: number;
  capacidadKg: string | null;
  volumenM3: string | null;
  habilitacionCan: string | null;
  gps: "ACTIVO" | "INACTIVO" | null;
  tipoVehiculo: { id: number; nombre: string; carroceria: string } | null;
  transportista: FlotaRef;
  documentos: ResumenDocumentos;
};

export type Chofer = Desactivable & {
  id: number;
  nombre: string;
  documento: string;
  nacionalidad: string | null;
  licenciaNumero: string | null;
  licenciaCategoria: string | null;
  licenciaVence: string | null;
  experienciaAnios: number | null;
  transportistaId: number;
  transportista: FlotaRef;
  documentos: ResumenDocumentos;
};

export type TipoDocumento = Desactivable & {
  id: number;
  codigo: string | null;
  nombre: string;
  aplicaA: AplicaA;
  obligatorio: boolean;
  soloInternacional: boolean;
  conVencimiento: boolean;
  diasAlerta: number;
};

export type DocumentoDelTitular = {
  tipo: TipoDocumento;
  documento: { id: number; numero: string | null; vence: string | null } | null;
  estado: EstadoDocumento;
};

export type Regla = Desactivable & {
  id: number;
  tipoVehiculoId: number | null;
  claseCarga: string | null;
  licenciaMinima: string;
  experienciaMinimaAnios: number | null;
  documentosRequeridos: number[];
  auxiliarDesdeHoras: number | null;
};

export type Tarifa = {
  id: number;
  rutaId: number;
  tipoVehiculoId: number;
  valor: string;
  vigenciaDesde: string;
  vigenciaHasta: string | null;
};

export type MatrizTarifas = {
  tipos: { id: number; nombre: string }[];
  filas: {
    ruta: { id: number; nombre: string; servicio: "NACIONAL" | "INTERNACIONAL"; activo: boolean };
    celdas: { tipoVehiculoId: number; tarifa: Tarifa | null }[];
  }[];
};

export type CambioTarifa = {
  id: number;
  valorAnterior: string | null;
  valorNuevo: string;
  vigenciaDesde: string;
  vigenciaHasta: string | null;
  usuario: string;
  fecha: string;
};

export type Impuesto = { servicio: "NACIONAL" | "INTERNACIONAL"; porcentaje: string | null; vigenteDesde: string };
