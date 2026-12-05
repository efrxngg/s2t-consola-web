import * as v from "valibot";
import { aDecimal } from "./formato";
import { esFechaReal, tieneLetras } from "./validaciones";

// Piezas de Valibot para formularios cuyos valores llegan como texto.

export const CORREO = /^\S+@\S+\.\S+$/;

export const correoOpcional = v.pipe(
  v.string(),
  v.trim(),
  v.check((s) => s === "" || CORREO.test(s), "Correo inválido"),
);
export const correoObligatorio = v.pipe(
  v.string(),
  v.trim(),
  v.check((s) => CORREO.test(s), "Correo inválido"),
);

export const fechaOpcional = v.pipe(
  v.string(),
  v.check((s) => s === "" || esFechaReal(s), "Fecha inválida"),
);
export const fechaObligatoria = (mensaje = "Indique la fecha") =>
  v.pipe(v.string(), v.minLength(1, mensaje), v.check(esFechaReal, "Fecha inválida"));

export const conLetras = (mensaje = "Debe contener letras") => v.check((s: string) => tieneLetras(s), mensaje);

export type OpcionesNumero = {
  min?: number;
  max?: number;
  /** El mínimo no es válido (p. ej. «mayor que 0»). */
  mayorQue?: number;
  entero?: boolean;
};

/** Mensaje de error de un número escrito como texto, o undefined si es válido o está vacío. */
export function errorNumero(
  texto: string | null | undefined,
  o: OpcionesNumero,
  etiqueta = "Valor",
): string | undefined {
  const s = aDecimal(texto);
  if (s == null) return undefined;
  if (!/^\d+(\.\d+)?$/.test(s)) return "Número inválido";
  if (o.entero && s.includes(".")) return "Número entero sin decimales";
  const n = Number(s);
  if (o.mayorQue != null) {
    if (n <= o.mayorQue) return `${etiqueta} debe ser mayor que ${o.mayorQue}`;
    if (o.max != null && n > o.max) return `${etiqueta} no puede superar ${o.max}`;
    return undefined;
  }
  if (o.min != null && o.max != null && (n < o.min || n > o.max))
    return `${etiqueta} debe estar entre ${o.min} y ${o.max}`;
  if (o.min != null && n < o.min) return `${etiqueta} debe ser ${o.min} o más`;
  if (o.max != null && n > o.max) return `${etiqueta} no puede superar ${o.max}`;
  return undefined;
}

/** Solo el rango (vacío vale); el formato lo revisa otra acción del esquema. */
export const rango = (o: OpcionesNumero, etiqueta?: string) =>
  v.check(
    (s: string) => errorNumero(s, o, etiqueta) === undefined,
    (i) => errorNumero(i.input, o, etiqueta) ?? "Número inválido",
  );

/** Número opcional (vacío vale) dentro del rango. */
export const numeroOpcional = (o: OpcionesNumero, etiqueta?: string) =>
  v.pipe(
    v.string(),
    v.check(
      (s) => errorNumero(s, o, etiqueta) === undefined,
      (i) => errorNumero(i.input, o, etiqueta) ?? "Número inválido",
    ),
  );

/** Número obligatorio dentro del rango. */
export const numeroObligatorio = (o: OpcionesNumero, etiqueta?: string, vacio = "Obligatorio") =>
  v.pipe(
    v.string(),
    v.check((s) => aDecimal(s) != null, vacio),
    v.check(
      (s) => errorNumero(s, o, etiqueta) === undefined,
      (i) => errorNumero(i.input, o, etiqueta) ?? "Número inválido",
    ),
  );

export const MOTIVO_MIN = 5;
export const MENSAJE_MOTIVO = "Indique un motivo de al menos 5 caracteres, con letras";

/** Motivo de rechazo, desactivación o calificación: al menos 5 caracteres y con letras. */
export function errorMotivo(motivo: string): string | undefined {
  const m = motivo.trim();
  if (m.length < MOTIVO_MIN || !tieneLetras(m)) return MENSAJE_MOTIVO;
  return undefined;
}

export const motivoValido = v.pipe(
  v.string(),
  v.trim(),
  v.check(
    (s) => errorMotivo(s) === undefined,
    (i) => errorMotivo(i.input) ?? "Motivo inválido",
  ),
);
