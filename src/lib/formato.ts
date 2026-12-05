// Idioma y formato del PRD: español, montos en USD con dos decimales, fechas DD/MM/AAAA, hora de Ecuador.
// Los montos los calcula el back; aquí solo se muestran.

const ZONA = "America/Guayaquil";
const numero = new Intl.NumberFormat("es-EC", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const entero = new Intl.NumberFormat("es-EC", { maximumFractionDigits: 2 });

export function usd(valor: string | number | null | undefined): string {
  if (valor == null || valor === "") return "—";
  return `USD ${numero.format(Number(valor))}`;
}

export function monto(valor: string | number | null | undefined): string {
  if (valor == null || valor === "") return "—";
  return numero.format(Number(valor));
}

export function cantidad(valor: string | number | null | undefined, unidad = ""): string {
  if (valor == null || valor === "") return "—";
  return `${entero.format(Number(valor))}${unidad ? ` ${unidad}` : ""}`;
}

export function toneladas(kg: string | number | null | undefined): string {
  if (kg == null || kg === "") return "—";
  return `${numero.format(Number(kg) / 1000)} t`;
}

/** AAAA-MM-DD → DD/MM/AAAA, sin tocar la zona horaria. */
export function fecha(iso: string | null | undefined): string {
  if (!iso) return "—";
  const [a, m, d] = iso.slice(0, 10).split("-");
  return `${d}/${m}/${a}`;
}

/** Marca de tiempo ISO → DD/MM/AAAA hh:mm en hora de Ecuador. */
export function fechaHora(iso: string | null | undefined): string {
  if (!iso) return "—";
  const partes = new Intl.DateTimeFormat("es-EC", {
    timeZone: ZONA,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(new Date(iso));
  const p = (t: string) => partes.find((x) => x.type === t)?.value ?? "";
  return `${p("day")}/${p("month")}/${p("year")} ${p("hour")}:${p("minute")}`;
}

export function hoyEcuador(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: ZONA }).format(new Date());
}

// Entero con puntos de millar bien formados: «3.100», «12.345», «1.000.000» (no «0.125» ni «1.83»).
const MILES = /^[1-9]\d{0,2}(\.\d{3})+$/;

/**
 * Lo que la persona escribe («1.830,00», «1830.5», «2 743,39») → «1830.00» para el BFF.
 * Formato ecuatoriano: sin coma, «3.100» es 3100 (el punto agrupa de a tres); con coma, la coma es el
 * decimal y los puntos del entero son millares. Los grupos mal formados («2.743.39», «1.83,00») se
 * rechazan, no se adivinan. Devuelve null si está vacío y el texto tal cual si no es un número,
 * para que la validación lo marque.
 */
export function aDecimal(texto: string | null | undefined): string | null {
  const limpio = (texto ?? "").replace(/\s|USD|kg|m³|t/gi, "").trim();
  if (!limpio) return null;
  if (limpio.includes(",")) {
    const partes = limpio.split(",");
    const [entera, decimal] = partes;
    const valido =
      partes.length === 2 && /^\d+$/.test(decimal ?? "") && (/^\d+$/.test(entera ?? "") || MILES.test(entera ?? ""));
    return valido ? `${(entera ?? "").replace(/\./g, "")}.${decimal}` : limpio;
  }
  return MILES.test(limpio) ? limpio.replace(/\./g, "") : limpio;
}

export const ESTADOS = {
  SOLICITADO: "Solicitado",
  COTIZADO: "Cotizado",
  APROBADO: "Aprobado",
  RECHAZADO: "Rechazado",
} as const;

export const CANALES = { CORREO: "Correo", TELEFONO: "Teléfono", WHATSAPP: "WhatsApp", PORTAL: "Portal web" } as const;
export const SERVICIOS = { NACIONAL: "Nacional", INTERNACIONAL: "Internacional" } as const;
