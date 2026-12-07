// Validaciones lógicas de entrada; mismas reglas y nombres que Shared/domain/Validaciones.ts de la API.

export function esFechaReal(s: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return false;
  const [anio, mes, dia] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const f = new Date(Date.UTC(anio, mes - 1, dia));
  return f.getUTCFullYear() === anio && f.getUTCMonth() === mes - 1 && f.getUTCDate() === dia;
}

const provinciaValida = (s: string) => {
  const p = Number(s.slice(0, 2));
  return (p >= 1 && p <= 24) || p === 30;
};

export function esCedulaEcuatoriana(s: string): boolean {
  if (!/^\d{10}$/.test(s) || !provinciaValida(s) || Number(s[2]) > 5) return false;
  let suma = 0;
  for (let i = 0; i < 9; i++) {
    let p = Number(s[i]) * (i % 2 === 0 ? 2 : 1);
    if (p > 9) p -= 9;
    suma += p;
  }
  return (10 - (suma % 10)) % 10 === Number(s[9]);
}

export function esRucEcuatoriano(s: string): boolean {
  if (!/^\d{13}$/.test(s) || !provinciaValida(s) || s.slice(10) === "000") return false;
  const tercero = Number(s[2]);
  if (tercero <= 5) return esCedulaEcuatoriana(s.slice(0, 10));
  return tercero === 6 || tercero === 9;
}

export function esIdentificacionTributaria(s: string): boolean {
  if (!/^[A-Za-z0-9-]{5,20}$/.test(s)) return false;
  if (/^\d{13}$/.test(s)) return esRucEcuatoriano(s);
  if (/^\d{10}$/.test(s) && provinciaValida(s)) return esCedulaEcuatoriana(s);
  return true;
}

export const MENSAJE_CLAVE = "La contraseña debe tener entre 8 y 100 caracteres, con al menos una letra y un número";

/** Misma regla que la API: 8 a 100 caracteres, con una letra y un número. */
export function esClaveValida(s: string): boolean {
  return s.length >= 8 && s.length <= 100 && /\p{L}/u.test(s) && /\d/.test(s);
}

export function esTelefono(s: string): boolean {
  if (!/^\+?[0-9 ()-]*$/.test(s)) return false;
  const digitos = s.replace(/\D/g, "").length;
  return digitos >= 7 && digitos <= 15;
}

const letras = (s: string) => (s.match(/\p{L}/gu) ?? []).length;

export function esNombrePersona(s: string): boolean {
  return letras(s) >= 2 && !/\d/.test(s);
}

export function tieneLetras(s: string): boolean {
  return letras(s) >= 1;
}

const sinTildes = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").trim().toLowerCase();

export function esPlaca(placa: string, pais?: string | null): boolean {
  const p = placa.trim().toUpperCase();
  const nacional = !pais?.trim() || sinTildes(pais) === "ecuador";
  if (nacional) return /^[A-Z]{2,3}-?\d{3,4}$/.test(p);
  return /^[A-Z0-9-]{4,10}$/.test(p) && /\d/.test(p);
}

export function esAnioVehiculo(s: string): boolean {
  if (!/^\d{4}$/.test(s)) return false;
  const n = Number(s);
  return n >= 1950 && n <= new Date().getFullYear() + 1;
}

export function esVin(s: string): boolean {
  return /^[A-HJ-NPR-Z0-9]{17}$/.test(s);
}

export function esNumeroContenedor(s: string): boolean {
  return /^[A-Z]{3}[UJZ]\d{7}$/.test(s);
}

const partes = (f: string): [number, number, number] => {
  const [a, m, d] = f.split("-").map(Number);
  return [a ?? 0, m ?? 0, d ?? 0];
};

/** Años cumplidos a la fecha `hoy` (ambas AAAA-MM-DD). */
export function edadEn(fechaNacimiento: string, hoy: string): number {
  const [a, m, d] = partes(fechaNacimiento);
  const [ha, hm, hd] = partes(hoy);
  return ha - a - (hm < m || (hm === m && hd < d) ? 1 : 0);
}

/** Suma `dias` a una fecha AAAA-MM-DD. */
export function sumarDias(fecha: string, dias: number): string {
  const [a, m, d] = partes(fecha);
  return new Date(Date.UTC(a, m - 1, d + dias)).toISOString().slice(0, 10);
}

/** Texto comparable sin mayúsculas, tildes ni espacios sobrantes. */
export function normalizarTexto(s: string): string {
  return sinTildes(s).replace(/\s+/g, " ");
}
