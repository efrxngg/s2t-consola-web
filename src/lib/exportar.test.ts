import { expect, test } from "bun:test";
import type { FilaTablero } from "@/api/tipos";
import { COLUMNAS_TABLERO, tableroACsv } from "./exportar";

const fila: FilaTablero = {
  id: 1,
  numero: "EXP-2026-0001",
  estado: "COTIZADO",
  abiertoEn: "2026-10-30T10:00:00Z",
  fechaCargue: "2026-11-15",
  creadoPor: { id: 2, nombre: "Andrea Comercial" },
  cliente: { id: 1, razonSocial: "Importaciones Herrapartes S.A.S", estado: "REGISTRADO" },
  servicio: "INTERNACIONAL",
  ruta: "Manta → Cali",
  rutaEspecial: false,
  tipoCarga: "Pegamentos; varios",
  pesoKg: "2743.39",
  cotizacion: {
    numero: "COT-TB2026-001",
    estado: "ENVIADA",
    total: "2047.09",
    aprobacionManual: null,
    recorrido: null,
  },
  verificacion: null,
};

test("R21 · el CSV trae las columnas del tablero, el filtro aplicado y abre en Excel", () => {
  const csv = tableroACsv([fila], { estado: "COTIZADO", q: "manta" });
  const lineas = csv.split("\r\n");
  expect(csv.startsWith("﻿")).toBe(true);
  expect(lineas[0]).toContain("Cotizado");
  expect(lineas[0]).toContain("manta");
  expect(lineas[1]).toBe(COLUMNAS_TABLERO.join(";"));
  expect(lineas[2]).toBe(
    "EXP-2026-0001;Cotizado;15/11/2026;Importaciones Herrapartes S.A.S;Manta → Cali;Internacional;COT-TB2026-001;2047,09;;;Andrea Comercial",
  );
});
