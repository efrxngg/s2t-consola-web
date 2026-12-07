import { expect, type Page, test } from "@playwright/test";
import { ANDREA, CLAVE, entrar, JOHANN } from "./ayudantes";

// Inicio de sesión con OAuth 2.0 (correo y contraseña contra /oauth/token), el cierre de sesión,
// la renovación del acceso con el token de refresco y la contraseña de los usuarios nuevos.
// Los usuarios y la contraseña son los de la semilla de la API.

const ASISTENTE = { correo: "asistente@transbolivariana.test", nombre: "Lucía Asistente" };

const correo = (page: Page) => page.getByLabel("Correo electrónico");
const clave = (page: Page) => page.getByLabel("Contraseña", { exact: true });
const iniciar = (page: Page) => page.getByRole("button", { name: "Iniciar sesión" });
const alerta = (page: Page, texto: string | RegExp) => page.getByRole("alert").filter({ hasText: texto });
const tokens = (page: Page) =>
  page.evaluate(() => JSON.parse(sessionStorage.getItem("s2t.sesion") ?? "null") as Record<string, unknown> | null);

test.beforeEach(async ({ page }) => {
  await page.route("https://tile.openstreetmap.org/**", (r) => r.abort());
});

test.describe("Pantalla de ingreso", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/ingreso");
  });

  test("muestra el formulario y la presentación del diseño", async ({ page }) => {
    await expect(page.getByRole("heading", { name: "Iniciar sesión" })).toBeVisible();
    await expect(page.getByText("Ingresa tus credenciales para continuar.")).toBeVisible();
    await expect(correo(page)).toHaveAttribute("placeholder", "nombre@empresa.com");
    await expect(clave(page)).toHaveAttribute("placeholder", "Ingresa tu contraseña");
    await expect(page.getByRole("button", { name: "¿Olvidaste tu contraseña?" })).toBeVisible();
    await expect(page.getByText("¿Necesitas acceso? Contacta al administrador.")).toBeVisible();
    await expect(page.getByText("Acceso exclusivo para usuarios autorizados.")).toBeVisible();
    await expect(page.getByRole("heading", { name: /Tu operación,\s+en un solo lugar\./ })).toBeVisible();
    for (const t of ["Solicitudes y clientes", "Carga y flota", "Configuración y control"]) {
      await expect(page.getByText(t, { exact: true })).toBeVisible();
    }
    await expect(page.getByText("Sistema de gestión de transporte")).toBeVisible();
    // No hay «Recordarme»: la sesión vive solo en la pestaña.
    await expect(page.getByText("Recordarme")).toHaveCount(0);
  });

  test("sin datos pide el correo y la contraseña y no llama al servidor", async ({ page }) => {
    let llamadas = 0;
    page.on("request", (r) => {
      if (r.url().includes("/api/oauth/token")) llamadas++;
    });
    await iniciar(page).click();
    await expect(alerta(page, "Ingrese su correo electrónico")).toBeVisible();
    await expect(alerta(page, "Ingrese su contraseña")).toBeVisible();
    expect(llamadas).toBe(0);

    await correo(page).fill("no-es-un-correo");
    await clave(page).fill("x");
    await iniciar(page).click();
    await expect(alerta(page, "Correo inválido")).toBeVisible();
    expect(llamadas).toBe(0);
  });

  test("«Mostrar» deja ver la contraseña y «Ocultar» la esconde", async ({ page }) => {
    await clave(page).fill("MiClave123");
    await expect(clave(page)).toHaveAttribute("type", "password");
    await page.getByRole("button", { name: "Mostrar" }).click();
    await expect(clave(page)).toHaveAttribute("type", "text");
    await page.getByRole("button", { name: "Ocultar" }).click();
    await expect(clave(page)).toHaveAttribute("type", "password");
  });

  test("«¿Olvidaste tu contraseña?» explica que la restablece un administrador", async ({ page }) => {
    await page.getByRole("button", { name: "¿Olvidaste tu contraseña?" }).click();
    await expect(page.getByText("La contraseña la restablece un administrador del sistema.")).toBeVisible();
  });

  test("una contraseña incorrecta se rechaza sin decir cuál de los dos datos falló", async ({ page }) => {
    await correo(page).fill(ANDREA.correo);
    await clave(page).fill("OtraClave123");
    await iniciar(page).click();
    await expect(page.getByText("Correo o contraseña incorrectos")).toBeVisible();
    await expect(page).toHaveURL(/\/ingreso/);
    expect(await tokens(page)).toBeNull();

    await correo(page).fill("nadie@transbolivariana.test");
    await iniciar(page).click();
    await expect(page.getByText("Correo o contraseña incorrectos")).toBeVisible();
  });

  test("tras cinco intentos fallidos bloquea el correo aunque la contraseña sea la buena", async ({ page }) => {
    const objetivo = `bloqueo-${Date.now()}@transbolivariana.test`;
    await correo(page).fill(objetivo);
    for (let i = 0; i < 5; i++) {
      await clave(page).fill(`Incorrecta${i}`);
      await iniciar(page).click();
      await expect(page.getByText("Correo o contraseña incorrectos")).toBeVisible();
    }
    await clave(page).fill(CLAVE);
    await iniciar(page).click();
    await expect(page.getByText(/Demasiados intentos fallidos/)).toBeVisible();
  });
});

test.describe("Sesión", () => {
  test("entra con correo y contraseña, ve su tablero y puede cerrar la sesión", async ({ page }) => {
    await entrar(page, ANDREA);
    await expect(page).toHaveURL(/\/$/);
    const encabezado = page.getByRole("banner");
    await expect(encabezado.getByText(ANDREA.nombre)).toBeVisible();
    await expect(encabezado.getByText("Comercial", { exact: true })).toBeVisible();

    // La sesión sobrevive a recargar la página.
    await page.reload();
    await expect(encabezado.getByText(ANDREA.nombre)).toBeVisible();

    const revocada = page.waitForResponse((r) => r.url().endsWith("/api/oauth/revoke"));
    await page.getByRole("button", { name: "Cerrar sesión" }).click();
    expect((await revocada).ok()).toBe(true);
    await expect(page).toHaveURL(/\/ingreso/);
    expect(await tokens(page)).toBeNull();

    // Sin sesión, una pantalla interna manda al ingreso y recuerda a dónde volver.
    await page.goto("/clientes");
    await expect(page).toHaveURL(/\/ingreso\?volver=%2Fclientes/);
    await correo(page).fill(ANDREA.correo);
    await clave(page).fill(CLAVE);
    await iniciar(page).click();
    await expect(page).toHaveURL(/\/clientes$/);
  });

  test("las llamadas llevan el token y las cabeceras del modo simulado ya no existen", async ({ page }) => {
    const cabeceras: Record<string, string>[] = [];
    page.on("request", (r) => {
      const { pathname } = new URL(r.url());
      if (pathname.startsWith("/api/") && !pathname.startsWith("/api/oauth/")) cabeceras.push(r.headers());
    });
    await entrar(page, ANDREA);
    await expect(page.getByRole("banner").getByText(ANDREA.nombre)).toBeVisible();
    expect(cabeceras.length).toBeGreaterThan(0);
    for (const h of cabeceras) {
      expect(h.authorization).toMatch(/^Bearer [\w-]+\.[\w-]+\.[\w-]+$/);
      expect(h["x-user"]).toBeUndefined();
      expect(h["x-role"]).toBeUndefined();
    }
  });

  test("un usuario con varios roles elige con cuál entra", async ({ page }) => {
    await page.goto("/ingreso");
    await correo(page).fill(ASISTENTE.correo);
    await clave(page).fill(CLAVE);
    await iniciar(page).click();
    const rol = page.getByLabel("Rol con el que entra");
    await expect(rol).toBeVisible();
    await expect(rol.locator("option")).toHaveText(["Elija un rol", "Comercial", "Operaciones"]);

    // Sin elegir no avanza.
    await iniciar(page).click();
    await expect(alerta(page, "Elija el rol con el que entra")).toBeVisible();

    await rol.selectOption("OPERACIONES");
    await iniciar(page).click();
    await expect(page).not.toHaveURL(/\/ingreso/);
    const encabezado = page.getByRole("banner");
    await expect(encabezado.getByText(ASISTENTE.nombre)).toBeVisible();
    await expect(encabezado.getByText("Operaciones", { exact: true })).toBeVisible();
  });

  test("un acceso vencido se renueva solo con el token de refresco", async ({ page }) => {
    await entrar(page, ANDREA);
    const antes = await tokens(page);
    // Se estropea el acceso: la API lo rechaza y la consola renueva sin que el usuario lo note.
    await page.evaluate(() => {
      const t = JSON.parse(sessionStorage.getItem("s2t.sesion") ?? "{}");
      t.accessToken = "caducado.caducado.caducado";
      sessionStorage.setItem("s2t.sesion", JSON.stringify(t));
    });
    const renovado = page.waitForResponse(
      (r) => r.url().endsWith("/api/oauth/token") && r.request().postData()?.includes("refresh_token") === true,
    );
    await page.reload();
    expect((await renovado).ok()).toBe(true);
    await expect(page.getByRole("banner").getByText(ANDREA.nombre)).toBeVisible();
    const despues = await tokens(page);
    expect(despues?.accessToken).not.toBe("caducado.caducado.caducado");
    // El refresco rotó: el anterior ya no sirve.
    expect(despues?.refreshToken).not.toBe(antes?.refreshToken);
  });

  test("si el refresco ya no sirve, vuelve al ingreso", async ({ page }) => {
    await entrar(page, ANDREA);
    await page.evaluate(() => {
      sessionStorage.setItem(
        "s2t.sesion",
        JSON.stringify({ accessToken: "x.y.z", refreshToken: "inventado", expiraEn: Date.now() + 600_000 }),
      );
    });
    await page.reload();
    await expect(page).toHaveURL(/\/ingreso/);
    expect(await tokens(page)).toBeNull();
  });

  test("un refresco ya usado no se puede volver a usar", async ({ page, request }) => {
    await entrar(page, ANDREA);
    const t = await tokens(page);
    const usar = () =>
      request.post("/api/oauth/token", { data: { grant_type: "refresh_token", refresh_token: t?.refreshToken } });
    expect((await usar()).status()).toBe(200);
    const repetido = await usar();
    expect(repetido.status()).toBe(401);
    expect((await repetido.json()).error.codigo).toBe("REFRESCO_INVALIDO");
  });
});

test.describe("Contraseñas de los usuarios", () => {
  test("Gerencia crea un usuario con contraseña temporal y la restablece después", async ({ page }) => {
    const nuevo = `nuevo-${Date.now()}@transbolivariana.test`;
    await entrar(page, JOHANN);
    await page.goto("/accesos?pestana=usuarios");
    const formulario = page.locator("form").filter({ has: page.getByRole("button", { name: "Crear usuario" }) });

    await formulario.getByLabel("Nombre completo").fill("Sofía Pruebas");
    await formulario.getByLabel("Cédula").fill("0400791281");
    await formulario.getByLabel("Correo").fill(nuevo);
    await formulario.getByLabel("Comercial").check();
    // Contraseña débil: no se envía.
    await formulario.getByLabel("Contraseña temporal").fill("corta");
    await formulario.getByRole("button", { name: "Crear usuario" }).click();
    await expect(formulario.getByText(/La contraseña debe tener entre 8 y 100 caracteres/)).toBeVisible();

    await formulario.getByLabel("Contraseña temporal").fill("Temporal2026");
    await formulario.getByRole("button", { name: "Crear usuario" }).click();
    await expect(page.getByText("Se creó el usuario Sofía Pruebas.")).toBeVisible();

    // El usuario nuevo entra con esa contraseña.
    await page.getByRole("button", { name: "Cerrar sesión" }).click();
    await page.getByLabel("Correo electrónico").fill(nuevo);
    await clave(page).fill("Temporal2026");
    await iniciar(page).click();
    await expect(page.getByRole("banner").getByText("Sofía Pruebas")).toBeVisible();
    await page.getByRole("button", { name: "Cerrar sesión" }).click();

    // Gerencia restablece la contraseña: la anterior deja de valer y la nueva sirve.
    await entrar(page, JOHANN);
    await page.goto("/accesos?pestana=usuarios");
    const fila = page.getByRole("row").filter({ hasText: nuevo });
    await fila.getByRole("button", { name: "Restablecer contraseña" }).click();
    const dialogo = page.getByRole("dialog", { name: /Restablecer la contraseña de Sofía Pruebas/ });
    await dialogo.getByLabel("Contraseña temporal").fill("sinnumeros");
    await dialogo.getByRole("button", { name: "Restablecer" }).click();
    await expect(dialogo.getByText(/La contraseña debe tener entre 8 y 100 caracteres/)).toBeVisible();
    await dialogo.getByLabel("Contraseña temporal").fill("Otra2026clave");
    await dialogo.getByRole("button", { name: "Restablecer" }).click();
    await expect(dialogo).toBeHidden();

    await page.getByRole("button", { name: "Cerrar sesión" }).click();
    await page.getByLabel("Correo electrónico").fill(nuevo);
    await clave(page).fill("Temporal2026");
    await iniciar(page).click();
    await expect(page.getByText("Correo o contraseña incorrectos")).toBeVisible();
    await clave(page).fill("Otra2026clave");
    await iniciar(page).click();
    await expect(page.getByRole("banner").getByText("Sofía Pruebas")).toBeVisible();
  });
});
