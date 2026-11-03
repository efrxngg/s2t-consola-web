// Formas de las respuestas de /api/clientes (registro de clientes, R30).

export type EstadoCliente = "PROSPECTO" | "REGISTRADO";
export type EstadoDocumento = "VIGENTE" | "POR_VENCER" | "VENCIDO" | "FALTANTE" | "SIN_FECHA";

export type DatosCliente = {
  razonSocial: string;
  identificacion: string;
  direccion: string | null;
  contacto: string | null;
  telefono: string | null;
  correo: string | null;
};

export type ClienteResumen = DatosCliente & {
  id: number;
  estado: EstadoCliente;
  documentos: { total: number; vigentes: number; vencidos: number };
};

export type DocumentoCliente = {
  tipo: { id: number; nombre: string; obligatorio: boolean; conVencimiento: boolean; diasAlerta: number };
  documento: {
    numero: string | null;
    vence: string | null;
    tieneArchivo: boolean;
    archivoNombre: string | null;
    archivoSubidoEn: string | null;
  } | null;
  estado: EstadoDocumento;
};

export type FichaCliente = DatosCliente & {
  id: number;
  estado: EstadoCliente;
  creadoEn: string;
  registradoEn: string | null;
  registradoPorNombre: string | null;
  documentos: DocumentoCliente[];
  faltantesParaRegistrar: string[];
  /** Formas de pago a crédito que Gerencia le autorizó. */
  condicionesPagoIds: number[];
};
