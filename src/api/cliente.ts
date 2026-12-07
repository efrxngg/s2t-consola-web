// Cliente HTTP hacia s2t-consola-bff. Las respuestas no se revalidan: el BFF y la API ya validaron.
// La sesión es de OAuth 2.0: el token de acceso viaja en `Authorization: Bearer` y se renueva solo
// con el de refresco, que rota en cada uso.

const CLAVE = "s2t.sesion";

/** Antes de que venza el acceso se renueva, para no esperar a que una llamada falle. */
const MARGEN_MS = 30_000;

export type Tokens = { accessToken: string; refreshToken: string; expiraEn: number };

type RespuestaToken = { access_token: string; refresh_token: string; expires_in: number };

// Los tokens viven en sessionStorage: se pierden al cerrar la pestaña, no quedan guardados en el equipo.
export function tokensGuardados(): Tokens | null {
  try {
    const crudo = sessionStorage.getItem(CLAVE);
    return crudo ? (JSON.parse(crudo) as Tokens) : null;
  } catch {
    return null;
  }
}

export function guardarTokens(tokens: Tokens | null) {
  try {
    if (tokens) sessionStorage.setItem(CLAVE, JSON.stringify(tokens));
    else sessionStorage.removeItem(CLAVE);
  } catch {
    // Sin almacenamiento: no hay cómo mantener la sesión.
  }
}

export const haySesion = () => tokensGuardados() != null;

export class ErrorApi extends Error {
  constructor(
    readonly status: number,
    readonly codigo: string,
    message: string,
    readonly detalle?: unknown,
  ) {
    super(message);
  }

  /** Errores de campo que devuelve la API cuando la entrada no pasa la validación. */
  get campos(): { campo: string; mensaje: string }[] {
    return Array.isArray(this.detalle) ? (this.detalle as { campo: string; mensaje: string }[]) : [];
  }
}

async function errorDe(res: Response): Promise<ErrorApi> {
  const cuerpo = (await res.json().catch(() => null)) as {
    error?: { codigo: string; mensaje: string; detalle?: unknown };
  } | null;
  return new ErrorApi(
    res.status,
    cuerpo?.error?.codigo ?? "ERROR",
    cuerpo?.error?.mensaje ?? `Error ${res.status}`,
    cuerpo?.error?.detalle,
  );
}

async function leer<T>(res: Response): Promise<T> {
  if (res.ok) return (await res.json()) as T;
  // Un 401 que llega aquí ya intentó renovar el acceso: la sesión terminó.
  if (res.status === 401) {
    guardarTokens(null);
    window.dispatchEvent(new Event("s2t:sin-usuario"));
  }
  throw await errorDe(res);
}

// ---------- OAuth 2.0 ----------

async function solicitarTokens(cuerpo: Record<string, string>): Promise<Tokens> {
  const res = await fetch("/api/oauth/token", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(cuerpo),
  });
  if (!res.ok) throw await errorDe(res);
  const r = (await res.json()) as RespuestaToken;
  return { accessToken: r.access_token, refreshToken: r.refresh_token, expiraEn: Date.now() + r.expires_in * 1000 };
}

/** Entra con correo y contraseña (grant password). Un usuario con varios roles indica con cuál. */
export async function iniciarSesion(correo: string, clave: string, rol?: string) {
  guardarTokens(
    await solicitarTokens({
      grant_type: "password",
      username: correo,
      password: clave,
      ...(rol ? { scope: `rol:${rol}` } : {}),
    }),
  );
}

/** «renovado»; «terminada»: el refresco ya no sirve; «fallo»: no se pudo preguntar (red o servidor). */
type Renovacion = "renovado" | "terminada" | "fallo";

let renovando: Promise<Renovacion> | null = null;

/** Cambia el token de refresco por un par nuevo. Varias llamadas a la vez comparten una sola renovación. */
function renovar(): Promise<Renovacion> {
  if (!renovando) {
    renovando = renovarAhora().finally(() => {
      renovando = null;
    });
  }
  return renovando;
}

async function renovarAhora(): Promise<Renovacion> {
  const actual = tokensGuardados();
  if (!actual) return "terminada";
  try {
    guardarTokens(await solicitarTokens({ grant_type: "refresh_token", refresh_token: actual.refreshToken }));
    return "renovado";
  } catch (e) {
    // Refresco vencido, revocado o reusado: la sesión terminó. Un fallo de red o del servidor no la cierra.
    if (e instanceof ErrorApi && e.status >= 400 && e.status < 500) {
      guardarTokens(null);
      return "terminada";
    }
    return "fallo";
  }
}

const SIN_CONEXION = () =>
  new ErrorApi(503, "SIN_CONEXION", "No se pudo renovar la sesión; revise la conexión e intente de nuevo");

/** Cierra la sesión: revoca el refresco en el servidor (si se puede) y borra los tokens. */
export async function cerrarSesion() {
  const actual = tokensGuardados();
  guardarTokens(null);
  if (!actual) return;
  await fetch("/api/oauth/revoke", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token: actual.refreshToken }),
  }).catch(() => undefined);
}

// ---------- Llamadas ----------

function cabeceras(extra?: Record<string, string>): Headers {
  const h = new Headers(extra);
  const tokens = tokensGuardados();
  if (tokens) h.set("Authorization", `Bearer ${tokens.accessToken}`);
  return h;
}

/** Hace la llamada con el token vigente; si el servidor lo rechaza, renueva y la repite una vez. */
async function pedir(ruta: string, init: () => RequestInit, tipo?: string) {
  const extra = tipo ? { "Content-Type": tipo } : undefined;
  const enviar = () => fetch(`/api${ruta}`, { ...init(), headers: cabeceras(extra) });
  const tokens = tokensGuardados();
  if (tokens && tokens.expiraEn - MARGEN_MS < Date.now() && (await renovar()) === "fallo") throw SIN_CONEXION();
  const res = await enviar();
  if (res.status !== 401 || !tokensGuardados()) return res;
  const r = await renovar();
  if (r === "renovado") return enviar();
  if (r === "fallo") throw SIN_CONEXION();
  return res;
}

const JSON_TIPO = "application/json";

export const api = {
  get: <T>(ruta: string) => pedir(ruta, () => ({})).then((r) => leer<T>(r)),
  post: <T>(ruta: string, cuerpo?: unknown) =>
    pedir(
      ruta,
      () => ({ method: "POST", body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo) }),
      cuerpo === undefined ? undefined : JSON_TIPO,
    ).then((r) => leer<T>(r)),
  put: <T>(ruta: string, cuerpo: unknown) =>
    pedir(ruta, () => ({ method: "PUT", body: JSON.stringify(cuerpo) }), JSON_TIPO).then((r) => leer<T>(r)),
  subir: <T>(ruta: string, archivo: File) => {
    const form = new FormData();
    form.append("archivo", archivo);
    return pedir(ruta, () => ({ method: "POST", body: form })).then((r) => leer<T>(r));
  },
  /** Descarga un archivo con el token de acceso y lo entrega al navegador. */
  async descargar(ruta: string, nombre: string) {
    const res = await pedir(ruta, () => ({}));
    if (!res.ok) await leer(res);
    const url = URL.createObjectURL(await res.blob());
    const a = document.createElement("a");
    a.href = url;
    a.download = nombre;
    a.click();
    URL.revokeObjectURL(url);
  },
};

export function mensajeDeError(e: unknown): string {
  if (e instanceof ErrorApi) {
    const campos = e.campos.map((c) => `${c.campo}: ${c.mensaje}`).join(" · ");
    return campos ? `${e.message} (${campos})` : e.message;
  }
  return e instanceof Error ? e.message : "Ocurrió un error inesperado";
}
