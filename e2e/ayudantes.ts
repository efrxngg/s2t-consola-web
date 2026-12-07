import { type APIRequestContext, expect, type Page } from "@playwright/test";

// Ayudantes comunes de las pruebas de Playwright (solicitud y cotización).

// Los usuarios y la contraseña son los de la semilla de la API (e2e/pila.ts la corre con una base nueva).
export const CLAVE = process.env.SEED_CLAVE ?? "Transporte2026";
export const ANDREA = {
  nombre: "Andrea Comercial",
  id: 2,
  rol: "COMERCIAL",
  correo: "comercial@transbolivariana.test",
};
export const MARCO = {
  nombre: "Marco Coordinador",
  id: 3,
  rol: "OPERACIONES",
  correo: "operaciones@transbolivariana.test",
};
export const JOHANN = {
  nombre: "Ing. Johann Benítez",
  id: 1,
  rol: "GERENCIA",
  correo: "gerencia@transbolivariana.test",
};
export type Usuario = typeof ANDREA;

/** Fecha AAAA-MM-DD en Ecuador, `dias` después de hoy. */
export function enDias(dias: number) {
  const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Guayaquil" }).format(new Date());
  const d = new Date(`${hoy}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

/** Inicia sesión por la pantalla de ingreso con el correo y la contraseña del usuario. */
export async function entrar(page: Page, u: Usuario, clave = CLAVE) {
  await page.goto("/ingreso");
  await page.getByLabel("Correo electrónico").fill(u.correo);
  await page.getByLabel("Contraseña", { exact: true }).fill(clave);
  await page.getByRole("button", { name: "Iniciar sesión" }).click();
  await expect(page).not.toHaveURL(/\/ingreso/);
}

const tokens = new WeakMap<APIRequestContext, Map<string, string>>();

/** Token de acceso de OAuth 2.0 del usuario, pedido una vez por prueba. */
export async function tokenDe(request: APIRequestContext, u: Usuario) {
  const porUsuario = tokens.get(request) ?? new Map<string, string>();
  tokens.set(request, porUsuario);
  let token = porUsuario.get(u.correo);
  if (!token) {
    const res = await request.post("/api/oauth/token", {
      data: { grant_type: "password", username: u.correo, password: CLAVE, scope: `rol:${u.rol}` },
    });
    expect(res.ok(), `Iniciar sesión como ${u.correo}: ${await res.text()}`).toBe(true);
    token = (await res.json()).access_token as string;
    porUsuario.set(u.correo, token);
  }
  return token;
}

/** Llamada directa al BFF (por el proxy de la web) para preparar datos. */
export async function llamar(
  request: APIRequestContext,
  u: Usuario,
  metodo: "GET" | "POST" | "PUT",
  ruta: string,
  cuerpo?: unknown,
) {
  const res = await request.fetch(`/api${ruta}`, {
    method: metodo,
    headers: { Authorization: `Bearer ${await tokenDe(request, u)}` },
    data: cuerpo,
  });
  expect(res.ok(), `${metodo} ${ruta}: ${await res.text()}`).toBe(true);
  return res.json();
}

/** Solicitud de Novopan (cliente 2) creada por Andrea por el BFF entre dos ciudades del catálogo. */
export async function crearSolicitud(
  request: APIRequestContext,
  datos: { origen: string; destino: string; clase?: string; custodia?: boolean; pesoKg?: string },
) {
  const lugares: { id: number; ciudad: string }[] = await llamar(request, ANDREA, "GET", "/localidades?activas=true");
  const id = (ciudad: string) => lugares.find((l) => l.ciudad === ciudad)?.id;
  return llamar(request, ANDREA, "POST", "/expedientes", {
    cliente: { id: 2 },
    canal: "CORREO",
    origenId: id(datos.origen),
    destinoId: id(datos.destino),
    fechaCargue: enDias(20),
    tipoCarga: "Tableros aglomerados",
    claseCarga: datos.clase ?? "GENERAL",
    pesoKg: datos.pesoKg ?? "2743.39",
    volumenM3: "42",
    requiereCustodia: datos.custodia ?? false,
  });
}

// Pantalla de nueva solicitud.

export const combo = (page: Page, campo: "Origen" | "Destino") => page.getByRole("combobox", { name: campo });

export async function elegirLocalidad(page: Page, campo: "Origen" | "Destino", ciudad: string) {
  await combo(page, campo).fill(ciudad);
  await page.getByRole("listbox", { name: campo }).getByRole("option", { name: ciudad }).first().click();
  await expect(combo(page, campo)).toHaveValue(new RegExp(`^${ciudad},`));
}

export async function elegirCliente(page: Page, nombre: string) {
  await page.getByPlaceholder("Razón social o identificación").fill(nombre);
  await page.getByRole("button", { name: new RegExp(nombre) }).click();
  await expect(page.getByText(new RegExp(nombre)).first()).toBeVisible();
}

/** Los datos de carga obligatorios, válidos. */
export async function llenarCarga(
  page: Page,
  datos: { fecha?: string; tipo?: string; clase?: string; peso?: string; volumen?: string } = {},
) {
  await page.getByLabel("Fecha estimada de cargue").fill(datos.fecha ?? enDias(10));
  await page.getByLabel("Tipo de carga").fill(datos.tipo ?? "Pegamentos varios");
  await page.getByLabel("Clase de carga").selectOption(datos.clase ?? "FRAGIL");
  await page.getByLabel("Tonelaje (peso bruto, kg)").fill(datos.peso ?? "2.743,39");
  await page.getByLabel("Volumen (m³)").fill(datos.volumen ?? "42");
}

export const guardar = (page: Page) => page.getByRole("button", { name: "Guardar", exact: true });
export const error = (page: Page, texto: string) => page.getByRole("alert").filter({ hasText: texto });
export const esCrear = (r: { request(): { method(): string }; url(): string }) =>
  r.request().method() === "POST" && r.url().endsWith("/api/expedientes");

/** Guarda con el botón dado y devuelve el expediente que respondió la API. */
export async function guardarYLeer(page: Page, boton = guardar(page)) {
  const respuesta = page.waitForResponse(esCrear);
  await boton.click();
  const r = await respuesta;
  expect(r.status(), await r.text()).toBe(201);
  return r.json();
}
