import type { FilaTablero } from "@/api/tipos";
import { ESTADOS, fecha, SERVICIOS } from "./formato";

export const COLUMNAS_TABLERO = [
  "Expediente",
  "Estado",
  "Fecha de cargue",
  "Cliente",
  "Ruta",
  "Servicio",
  "Cotización",
  "Total USD",
  "Unidad",
  "Chofer",
  "Creado por",
] as const;

function celda(valor: string): string {
  return /[";\n]/.test(valor) ? `"${valor.replaceAll('"', '""')}"` : valor;
}

/**
 * CSV con separador «;» y BOM para que Excel en español lo abra con tildes y columnas correctas.
 * Lleva las mismas columnas y filas que el tablero muestra con sus filtros.
 */
export function tableroACsv(filas: FilaTablero[], filtros: { q?: string; estado?: string }): string {
  const encabezado = [
    `Tablero de viajes${filtros.estado ? ` · ${ESTADOS[filtros.estado as keyof typeof ESTADOS]}` : ""}${filtros.q ? ` · búsqueda «${filtros.q}»` : ""}`,
  ];
  const lineas = filas.map((f) =>
    [
      f.numero,
      ESTADOS[f.estado],
      fecha(f.fechaCargue),
      f.cliente.razonSocial,
      f.ruta,
      SERVICIOS[f.servicio],
      f.cotizacion?.numero ?? "",
      f.cotizacion?.total ? f.cotizacion.total.replace(".", ",") : "",
      f.verificacion?.unidad ?? "",
      f.verificacion?.chofer ?? "",
      f.creadoPor.nombre,
    ]
      .map(celda)
      .join(";"),
  );
  return `﻿${[encabezado.map(celda).join(";"), COLUMNAS_TABLERO.join(";"), ...lineas].join("\r\n")}`;
}

export function descargarTexto(contenido: string, nombre: string, tipo = "text/csv;charset=utf-8") {
  const url = URL.createObjectURL(new Blob([contenido], { type: tipo }));
  const a = document.createElement("a");
  a.href = url;
  a.download = nombre;
  a.click();
  URL.revokeObjectURL(url);
}
