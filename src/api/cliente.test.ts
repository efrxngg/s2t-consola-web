import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { api, cerrarSesion, ErrorApi, guardarTokens, haySesion, iniciarSesion, tokensGuardados } from "./cliente";

// Bun no trae DOM: se simulan el almacenamiento de la sesión, la ventana y el servidor OAuth.

type Peticion = { ruta: string; autorizacion: string | null; cuerpo: string };
let peticiones: Peticion[];
let eventos: string[];
let almacen: Map<string, string>;
let servidor: (p: Peticion) => Response | Promise<Response>;

const original = { fetch: globalThis.fetch, window: (globalThis as { window?: unknown }).window };

beforeEach(() => {
  peticiones = [];
  eventos = [];
  almacen = new Map();
  Object.assign(globalThis, {
    sessionStorage: {
      getItem: (k: string) => almacen.get(k) ?? null,
      setItem: (k: string, v: string) => almacen.set(k, v),
      removeItem: (k: string) => almacen.delete(k),
    },
  });
  const ventana = new EventTarget();
  ventana.addEventListener("s2t:sin-usuario", () => eventos.push("sin-usuario"));
  Object.assign(globalThis, { window: ventana });
  globalThis.fetch = (async (entrada: RequestInfo | URL, init?: RequestInit) => {
    const p = {
      ruta: String(entrada),
      autorizacion: new Headers(init?.headers).get("Authorization"),
      cuerpo: typeof init?.body === "string" ? init.body : "",
    };
    peticiones.push(p);
    return servidor(p);
  }) as typeof fetch;
});

afterEach(() => {
  globalThis.fetch = original.fetch;
  Object.assign(globalThis, { window: original.window });
});

const ok = (cuerpo: unknown) => Response.json(cuerpo);
const falla = (status: number, codigo: string, detalle?: unknown) =>
  Response.json({ error: { codigo, mensaje: `Error ${codigo}`, ...(detalle ? { detalle } : {}) } }, { status });
const tokens = (n: number, expiraEnMs = 900_000) => ({
  access_token: `acceso-${n}`,
  refresh_token: `refresco-${n}`,
  expires_in: expiraEnMs / 1000,
  token_type: "Bearer",
});
const conSesion = (n = 1, venceEnMs = 900_000) =>
  guardarTokens({ accessToken: `acceso-${n}`, refreshToken: `refresco-${n}`, expiraEn: Date.now() + venceEnMs });

describe("iniciar y cerrar sesión", () => {
  test("el inicio de sesión guarda los tokens y las llamadas llevan el acceso", async () => {
    servidor = (p) => (p.ruta === "/api/oauth/token" ? ok(tokens(1)) : ok({ hola: 1 }));
    await iniciarSesion("a@b.test", "Clave2026", "COMERCIAL");
    expect(JSON.parse(peticiones[0]?.cuerpo ?? "")).toEqual({
      grant_type: "password",
      username: "a@b.test",
      password: "Clave2026",
      scope: "rol:COMERCIAL",
    });
    expect(peticiones[0]?.autorizacion).toBeNull();
    expect(haySesion()).toBe(true);
    await api.get("/tablero");
    expect(peticiones[1]).toMatchObject({ ruta: "/api/tablero", autorizacion: "Bearer acceso-1" });
  });

  test("con credenciales malas no guarda nada ni avisa de sesión terminada", async () => {
    servidor = () => falla(401, "CREDENCIALES_INVALIDAS");
    const error = await iniciarSesion("a@b.test", "mala").catch((e) => e);
    expect(error).toBeInstanceOf(ErrorApi);
    expect(error.codigo).toBe("CREDENCIALES_INVALIDAS");
    expect(haySesion()).toBe(false);
    expect(eventos).toEqual([]);
  });

  test("si el usuario tiene varios roles el error trae la lista para elegir", async () => {
    servidor = () => falla(422, "ROL_REQUERIDO", { roles: [{ codigo: "COMERCIAL", nombre: "Comercial" }] });
    const error = (await iniciarSesion("a@b.test", "Clave2026").catch((e) => e)) as ErrorApi;
    expect(error.codigo).toBe("ROL_REQUERIDO");
    expect((error.detalle as { roles: unknown[] }).roles).toHaveLength(1);
  });

  test("cerrar sesión revoca el refresco y borra los tokens", async () => {
    servidor = () => new Response(null, { status: 200 });
    conSesion(3);
    await cerrarSesion();
    expect(haySesion()).toBe(false);
    expect(peticiones[0]?.ruta).toBe("/api/oauth/revoke");
    expect(JSON.parse(peticiones[0]?.cuerpo ?? "")).toEqual({ token: "refresco-3" });
  });

  test("cerrar sesión borra los tokens aunque el servidor no responda", async () => {
    servidor = () => {
      throw new Error("sin red");
    };
    conSesion();
    await cerrarSesion();
    expect(haySesion()).toBe(false);
  });
});

describe("renovación del acceso", () => {
  test("un 401 renueva con el refresco y repite la llamada con el acceso nuevo", async () => {
    conSesion(1);
    servidor = (p) => {
      if (p.ruta === "/api/oauth/token") return ok(tokens(2));
      return p.autorizacion === "Bearer acceso-2" ? ok({ listo: true }) : falla(401, "TOKEN_INVALIDO");
    };
    expect(await api.get("/tablero")).toEqual({ listo: true });
    expect(peticiones.map((p) => p.ruta)).toEqual(["/api/tablero", "/api/oauth/token", "/api/tablero"]);
    expect(JSON.parse(peticiones[1]?.cuerpo ?? "")).toEqual({
      grant_type: "refresh_token",
      refresh_token: "refresco-1",
    });
    expect(tokensGuardados()?.refreshToken).toBe("refresco-2");
    expect(eventos).toEqual([]);
  });

  test("varias llamadas que fallan a la vez comparten una sola renovación", async () => {
    conSesion(1);
    let renovaciones = 0;
    servidor = async (p) => {
      if (p.ruta === "/api/oauth/token") {
        renovaciones++;
        await new Promise((r) => setTimeout(r, 10));
        return ok(tokens(2));
      }
      return p.autorizacion === "Bearer acceso-2" ? ok({ listo: true }) : falla(401, "TOKEN_INVALIDO");
    };
    await Promise.all([api.get("/a"), api.get("/b"), api.get("/c")]);
    expect(renovaciones).toBe(1);
  });

  test("un acceso a punto de vencer se renueva antes de llamar", async () => {
    conSesion(1, 5_000);
    servidor = (p) => (p.ruta === "/api/oauth/token" ? ok(tokens(2)) : ok({}));
    await api.get("/tablero");
    expect(peticiones.map((p) => p.ruta)).toEqual(["/api/oauth/token", "/api/tablero"]);
    expect(peticiones[1]?.autorizacion).toBe("Bearer acceso-2");
  });

  test("si el refresco ya no sirve, la sesión termina y se avisa a la consola", async () => {
    conSesion(1);
    servidor = (p) => (p.ruta === "/api/oauth/token" ? falla(401, "REFRESCO_INVALIDO") : falla(401, "TOKEN_INVALIDO"));
    const error = (await api.get("/tablero").catch((e) => e)) as ErrorApi;
    expect(error).toBeInstanceOf(ErrorApi);
    expect(error.status).toBe(401);
    expect(haySesion()).toBe(false);
    expect(eventos).toEqual(["sin-usuario"]);
  });

  test("un fallo de red al renovar no cierra la sesión", async () => {
    conSesion(1);
    servidor = (p) => {
      if (p.ruta === "/api/oauth/token") throw new Error("sin red");
      return falla(401, "TOKEN_INVALIDO");
    };
    const error = (await api.get("/tablero").catch((e) => e)) as ErrorApi;
    expect(error.codigo).toBe("SIN_CONEXION");
    expect(haySesion()).toBe(true);
    expect(eventos).toEqual([]);
  });

  test("un 403 no intenta renovar", async () => {
    conSesion(1);
    servidor = () => falla(403, "SIN_PERMISO");
    const error = (await api.get("/tablero").catch((e) => e)) as ErrorApi;
    expect(error.status).toBe(403);
    expect(peticiones).toHaveLength(1);
    expect(haySesion()).toBe(true);
  });

  test("sin sesión, un 401 avisa de inmediato", async () => {
    servidor = () => falla(401, "SIN_TOKEN");
    await api.get("/tablero").catch(() => undefined);
    expect(peticiones).toHaveLength(1);
    expect(eventos).toEqual(["sin-usuario"]);
  });

  test("las llamadas con cuerpo se repiten completas tras renovar", async () => {
    conSesion(1);
    servidor = (p) => {
      if (p.ruta === "/api/oauth/token") return ok(tokens(2));
      return p.autorizacion === "Bearer acceso-2" ? ok({ id: 7 }) : falla(401, "TOKEN_INVALIDO");
    };
    expect(await api.post("/expedientes", { a: 1 })).toEqual({ id: 7 });
    const [primera, , repetida] = peticiones;
    expect(primera?.cuerpo).toBe('{"a":1}');
    expect(repetida?.cuerpo).toBe('{"a":1}');
  });
});
