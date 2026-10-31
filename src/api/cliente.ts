// Cliente HTTP hacia s2t-consola-bff. Las respuestas no se revalidan: el BFF y la API ya validaron.

const CLAVE = "s2t.ingreso";

export type Ingreso = { usuarioId: number; rol: string };

export function ingresoGuardado(): Ingreso | null {
  try {
    const crudo = localStorage.getItem(CLAVE);
    return crudo ? (JSON.parse(crudo) as Ingreso) : null;
  } catch {
    return null;
  }
}

export function guardarIngreso(ingreso: Ingreso | null) {
  try {
    if (ingreso) localStorage.setItem(CLAVE, JSON.stringify(ingreso));
    else localStorage.removeItem(CLAVE);
  } catch {
    // Sin almacenamiento local: se pedirá elegir usuario otra vez.
  }
}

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

function cabeceras(extra?: Record<string, string>): Headers {
  const h = new Headers(extra);
  const ingreso = ingresoGuardado();
  if (ingreso) {
    // Seguridad simulada del MVP: el usuario elegido y su rol viajan en cada llamada.
    h.set("X-User", String(ingreso.usuarioId));
    h.set("X-Role", ingreso.rol);
  }
  return h;
}

async function leer<T>(res: Response): Promise<T> {
  if (res.ok) return (await res.json()) as T;
  const cuerpo = (await res.json().catch(() => null)) as {
    error?: { codigo: string; mensaje: string; detalle?: unknown };
  } | null;
  if (res.status === 401) window.dispatchEvent(new Event("s2t:sin-usuario"));
  throw new ErrorApi(
    res.status,
    cuerpo?.error?.codigo ?? "ERROR",
    cuerpo?.error?.mensaje ?? `Error ${res.status}`,
    cuerpo?.error?.detalle,
  );
}

export const api = {
  get: <T>(ruta: string) => fetch(`/api${ruta}`, { headers: cabeceras() }).then((r) => leer<T>(r)),
  post: <T>(ruta: string, cuerpo?: unknown) =>
    fetch(`/api${ruta}`, {
      method: "POST",
      headers: cabeceras(cuerpo === undefined ? undefined : { "Content-Type": "application/json" }),
      body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
    }).then((r) => leer<T>(r)),
  put: <T>(ruta: string, cuerpo: unknown) =>
    fetch(`/api${ruta}`, {
      method: "PUT",
      headers: cabeceras({ "Content-Type": "application/json" }),
      body: JSON.stringify(cuerpo),
    }).then((r) => leer<T>(r)),
  subir: <T>(ruta: string, archivo: File) => {
    const form = new FormData();
    form.append("archivo", archivo);
    return fetch(`/api${ruta}`, { method: "POST", headers: cabeceras(), body: form }).then((r) => leer<T>(r));
  },
  /** Descarga un archivo con las cabeceras de usuario y lo entrega al navegador. */
  async descargar(ruta: string, nombre: string) {
    const res = await fetch(`/api${ruta}`, { headers: cabeceras() });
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
