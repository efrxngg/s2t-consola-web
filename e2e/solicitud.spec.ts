import { type APIRequestContext, expect, type Page, test } from "@playwright/test";

// La solicitud de cotización en el navegador, de principio a fin: la pantalla de nueva solicitud
// (R03), su edición y el recorrido del expediente hasta la aprobación o el rechazo.
// Uso: bun run e2e:ui
// playwright.config.ts levanta un stack aparte con una base nueva; con WEB_URL usa uno ya levantado.

const ANDREA = { nombre: "Andrea Comercial", id: 2, rol: "COMERCIAL", boton: "Comercial" };
const MARCO = { nombre: "Marco Coordinador", id: 3, rol: "OPERACIONES", boton: "Operaciones" };
const JOHANN = { nombre: "Ing. Johann Benítez", id: 1, rol: "GERENCIA", boton: "Gerencia" };
type Usuario = typeof ANDREA;

/** Fecha AAAA-MM-DD en Ecuador, `dias` después de hoy. */
function enDias(dias: number) {
  const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Guayaquil" }).format(new Date());
  const d = new Date(`${hoy}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

/** RUC de sociedad privada que no existe todavía: provincia 17, tercer dígito 9, establecimiento 001. */
const rucNuevo = () => `179${Date.now().toString().slice(-7)}001`;

async function entrar(page: Page, u: Usuario) {
  await page.goto("/ingreso");
  await page
    .getByRole("listitem")
    .filter({ hasText: u.nombre })
    .getByRole("button", { name: u.boton, exact: true })
    .click();
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page).not.toHaveURL(/\/ingreso/);
}

/** Llamada directa al BFF (por el proxy de la web) para preparar datos. */
async function llamar(
  request: APIRequestContext,
  u: Usuario,
  metodo: "GET" | "POST" | "PUT",
  ruta: string,
  cuerpo?: unknown,
) {
  const res = await request.fetch(`/api${ruta}`, {
    method: metodo,
    headers: { "X-User": String(u.id), "X-Role": u.rol },
    data: cuerpo,
  });
  expect(res.ok(), `${metodo} ${ruta}: ${await res.text()}`).toBe(true);
  return res.json();
}

/** Solicitud de Novopan Manta → Cali creada por Andrea por el BFF y, si se pide, cotizada y enviada. */
async function crearCotizada(request: APIRequestContext, { cotizar = true } = {}) {
  const lugares: { id: number; ciudad: string }[] = await llamar(request, ANDREA, "GET", "/localidades?activas=true");
  const id = (ciudad: string) => lugares.find((l) => l.ciudad === ciudad)?.id;
  const exp = await llamar(request, ANDREA, "POST", "/expedientes", {
    cliente: { id: 2 },
    canal: "CORREO",
    origenId: id("Manta"),
    destinoId: id("Cali"),
    fechaCargue: enDias(30),
    tipoCarga: "Tableros",
    claseCarga: "GENERAL",
    pesoKg: "1500",
    volumenM3: "30",
  });
  if (cotizar) {
    await llamar(request, ANDREA, "PUT", `/expedientes/${exp.id}/cotizacion`, {
      rutaId: exp.rutaSugerida.id,
      tipoVehiculoId: 1,
      lineas: [],
      vigenciaDias: 15,
      formaPago: "Crédito 30 días",
    });
    await llamar(request, ANDREA, "POST", `/expedientes/${exp.id}/cotizacion/envio`);
  }
  return exp;
}

const combo = (page: Page, campo: "Origen" | "Destino") => page.getByRole("combobox", { name: campo });

async function elegirLocalidad(page: Page, campo: "Origen" | "Destino", ciudad: string) {
  await combo(page, campo).fill(ciudad);
  await page.getByRole("listbox", { name: campo }).getByRole("option", { name: ciudad }).first().click();
  await expect(combo(page, campo)).toHaveValue(new RegExp(`^${ciudad},`));
}

async function elegirCliente(page: Page, nombre: string) {
  await page.getByPlaceholder("Razón social o identificación").fill(nombre);
  await page.getByRole("button", { name: new RegExp(nombre) }).click();
  await expect(page.getByText(new RegExp(nombre)).first()).toBeVisible();
}

/** Los datos de carga obligatorios, válidos. */
async function llenarCarga(
  page: Page,
  datos: { fecha?: string; tipo?: string; clase?: string; peso?: string; volumen?: string } = {},
) {
  await page.getByLabel("Fecha estimada de cargue").fill(datos.fecha ?? enDias(10));
  await page.getByLabel("Tipo de carga").fill(datos.tipo ?? "Pegamentos varios");
  await page.getByLabel("Clase de carga").selectOption(datos.clase ?? "FRAGIL");
  await page.getByLabel("Tonelaje (peso bruto, kg)").fill(datos.peso ?? "2.743,39");
  await page.getByLabel("Volumen (m³)").fill(datos.volumen ?? "42");
}

/** Un PNG de 1×1 píxel: hace de mosaico del mapa sin salir a internet. */
const PNG_1X1_BASE64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

const guardar = (page: Page) => page.getByRole("button", { name: "Guardar", exact: true });
const error = (page: Page, texto: string) => page.getByRole("alert").filter({ hasText: texto });
const esCrear = (r: { request(): { method(): string }; url(): string }) =>
  r.request().method() === "POST" && r.url().endsWith("/api/expedientes");

/** Guarda con el botón dado y devuelve el expediente que respondió la API. */
async function guardarYLeer(page: Page, boton = guardar(page)) {
  const respuesta = page.waitForResponse(esCrear);
  await boton.click();
  const r = await respuesta;
  expect(r.status(), await r.text()).toBe(201);
  return r.json();
}

test.beforeEach(async ({ page }) => {
  // Sin mosaicos de OpenStreetMap: las pruebas no dependen de internet.
  await page.route("https://tile.openstreetmap.org/**", (r) => r.abort());
});

test.describe("Nueva solicitud · validaciones", () => {
  test.beforeEach(async ({ page }) => {
    await entrar(page, ANDREA);
    await page.goto("/solicitudes/nueva");
    await expect(page.getByRole("heading", { name: "Solicitud de cotización" })).toBeVisible();
  });

  test("sin datos muestra todos los obligatorios a la vez y no llama a la API", async ({ page }) => {
    let enviada = false;
    page.on("request", (r) => {
      if (r.method() === "POST" && r.url().endsWith("/api/expedientes")) enviada = true;
    });

    await guardar(page).click();

    for (const texto of [
      "Busque y elija un cliente registrado",
      "Indique el origen",
      "Indique el destino",
      "Indique la fecha estimada de cargue",
      "Describa el tipo de carga",
      "Elija la clase de carga",
      "Indique el tonelaje en kg",
      "Indique el volumen en m³",
    ]) {
      await expect(error(page, texto)).toBeVisible();
    }
    expect(enviada).toBe(false);
    await expect(page).toHaveURL(/\/solicitudes\/nueva$/);
  });

  test("los campos numéricos no dejan escribir letras", async ({ page }) => {
    const peso = page.getByLabel("Tonelaje (peso bruto, kg)");
    await peso.pressSequentially("1a2.b500,c5");
    await expect(peso).toHaveValue("12.500,5");

    // Lo pegado se limpia y queda solo lo que corresponde.
    const volumen = page.getByLabel("Volumen (m³)");
    await volumen.fill("cuarenta 42 m³");
    await expect(volumen).toHaveValue("42");

    await page.getByRole("button", { name: "Nuevo", exact: true }).click();
    const telefono = page.getByRole("textbox", { name: "Teléfono" });
    await telefono.pressSequentially("+593 (99) abc123-4567");
    await expect(telefono).toHaveValue("+593 (99) 123-4567");
  });

  test("valida los datos del cliente nuevo", async ({ page }) => {
    await page.getByRole("button", { name: "Nuevo", exact: true }).click();
    await page.getByLabel("Razón social").fill("12345");
    await page.getByLabel("RUC / Cédula / NIT").fill("1712345678");
    await page.getByLabel("Contacto").fill("Juan 2");
    await page.getByRole("textbox", { name: "Teléfono" }).fill("099");
    await page.getByLabel("Correo electrónico").fill("sin-arroba");
    await guardar(page).click();

    await expect(error(page, "La razón social debe contener letras")).toBeVisible();
    await expect(error(page, "Identificación inválida")).toBeVisible();
    await expect(error(page, "Ingrese un nombre válido, sin números")).toBeVisible();
    await expect(error(page, "Teléfono inválido: 7 a 15 dígitos")).toBeVisible();
    await expect(error(page, "Correo inválido")).toBeVisible();
  });

  test("valida fechas, cantidades y que origen y destino sean distintos", async ({ page }) => {
    await elegirLocalidad(page, "Origen", "Manta");
    await elegirLocalidad(page, "Destino", "Manta");
    await page.getByLabel("Fecha estimada de cargue").fill(enDias(-1));
    await page.getByLabel("Tipo de carga").fill("1234");
    await page.getByLabel("Tonelaje (peso bruto, kg)").fill("0");
    await page.getByLabel("Volumen (m³)").fill("600");
    await page.getByLabel("Valor de la mercancía (USD)").fill("0");
    await guardar(page).click();

    await expect(error(page, "El origen y el destino no pueden ser el mismo")).toBeVisible();
    await expect(error(page, "La fecha de cargue no puede estar en el pasado")).toBeVisible();
    await expect(error(page, "El tipo de carga debe contener letras")).toBeVisible();
    await expect(error(page, "Indique el tonelaje en kg")).toBeVisible();
    await expect(error(page, "El volumen")).toBeVisible();
    await expect(error(page, "El valor")).toBeVisible();

    // Una fecha a más de un año tampoco se acepta.
    await page.getByLabel("Fecha estimada de cargue").fill(enDias(400));
    await guardar(page).click();
    await expect(error(page, "La fecha de cargue no puede superar un año desde hoy")).toBeVisible();
  });

  test("el error que devuelve la API se muestra junto al campo", async ({ page }) => {
    await page.route("**/api/expedientes", (r) =>
      r.request().method() === "POST"
        ? r.fulfill({
            status: 400,
            json: {
              error: {
                codigo: "DATOS_INVALIDOS",
                mensaje: "Datos inválidos",
                detalle: [{ campo: "pesoKg", mensaje: "Peso rechazado por la API" }],
              },
            },
          })
        : r.fallback(),
    );
    await elegirCliente(page, "Novopan del Ecuador");
    await elegirLocalidad(page, "Origen", "Manta");
    await elegirLocalidad(page, "Destino", "Cali");
    await llenarCarga(page);
    await guardar(page).click();

    await expect(page.getByText("Peso rechazado por la API", { exact: true })).toBeVisible();
    await expect(page.getByText(/Datos inválidos/)).toBeVisible();
    await expect(page).toHaveURL(/\/solicitudes\/nueva$/);
  });
});

test.describe("Nueva solicitud · cliente y ruta", () => {
  test.beforeEach(async ({ page }) => {
    await entrar(page, ANDREA);
    await page.goto("/solicitudes/nueva");
  });

  test("la búsqueda de cliente sin resultados sugiere registrarlo como nuevo", async ({ page }) => {
    await page.getByPlaceholder("Razón social o identificación").fill("zzzz-no-existe");
    await expect(page.getByText("Sin resultados. Regístrelo como cliente nuevo.")).toBeVisible();
  });

  test("las rutas recientes del cliente llenan origen y destino, y se pueden invertir", async ({ page, request }) => {
    await crearCotizada(request, { cotizar: false });
    await elegirCliente(page, "Novopan del Ecuador");
    await page.getByRole("button", { name: "Manta → Cali" }).click();
    await expect(combo(page, "Origen")).toHaveValue("Manta, Ecuador");
    await expect(combo(page, "Destino")).toHaveValue("Cali, Colombia");

    await page.getByRole("button", { name: "Invertir origen y destino" }).click();
    await expect(combo(page, "Origen")).toHaveValue("Cali, Colombia");
    await expect(combo(page, "Destino")).toHaveValue("Manta, Ecuador");
  });

  test("con ruta autorizada la muestra y la deja ver en el mapa", async ({ page }) => {
    await elegirLocalidad(page, "Origen", "Manta");
    await elegirLocalidad(page, "Destino", "Cali");
    await expect(page.getByText("Ruta autorizada: Manta → Cali")).toBeVisible();
    await expect(page.getByText("Ruta internacional")).toBeVisible();

    await page.getByRole("button", { name: "Ver en el mapa" }).first().click();
    const dialogo = page.getByRole("dialog");
    await expect(dialogo.getByText("Ruta autorizada Manta → Cali, con sus paradas en orden.")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialogo).toBeHidden();
  });

  test("el mapa de la ruta dibuja los mosaicos, las paradas en orden y el recorrido", async ({ page }) => {
    // Esta ruta va después de la del beforeEach global, así que tiene prioridad.
    await page.route("https://tile.openstreetmap.org/**", (r) =>
      r.fulfill({ contentType: "image/png", body: Buffer.from(PNG_1X1_BASE64, "base64") }),
    );
    await elegirLocalidad(page, "Origen", "Manta");
    await elegirLocalidad(page, "Destino", "Cali");
    await page.getByRole("button", { name: "Ver en el mapa" }).first().click();

    const dialogo = page.getByRole("dialog", { name: "Manta → Cali" });
    const mapa = dialogo.getByRole("region", { name: "Mapa de Manta → Cali" });
    await expect(mapa.locator("img.leaflet-tile-loaded").first()).toBeVisible();
    await expect(mapa.locator(".leaflet-marker-pane .mapa-marca-texto")).toHaveText(["O", "1", "2", "3", "D"]);
    await expect(mapa.locator(".leaflet-marker-pane .mapa-marca-frontera")).toHaveCount(1);
    await expect(mapa.locator("path.mapa-recorrido")).toHaveCount(1);
    await expect(dialogo.getByRole("list", { name: "Recorrido" }).getByRole("listitem")).toContainText([
      "Manta",
      "Tulcán",
      "Rumichaca",
      "Ipiales",
      "Cali",
    ]);
    await expect(dialogo.getByText("Sin ubicación en el mapa")).toHaveCount(0);
  });

  test("sin ruta autorizada avisa que será ruta especial", async ({ page }) => {
    await elegirLocalidad(page, "Origen", "Loja");
    await elegirLocalidad(page, "Destino", "Tulcán");
    await expect(page.getByText("Sin ruta autorizada entre estas ciudades")).toBeVisible();
    await expect(page.getByText("Ruta nacional")).toBeVisible();
  });

  test("una ciudad fuera del catálogo pide elegir el servicio antes de guardar", async ({ page }) => {
    await elegirCliente(page, "Novopan del Ecuador");
    await combo(page, "Origen").fill("Guaranda");
    await page.getByRole("option", { name: /Usar «Guaranda»/ }).click();
    await elegirLocalidad(page, "Destino", "Quito");
    await expect(page.getByText("Se cotizará como ruta especial", { exact: true })).toBeVisible();
    await llenarCarga(page);

    await guardar(page).click();
    await expect(page.getByText("Indique si el servicio es nacional o internacional")).toBeVisible();

    await page.getByRole("button", { name: "Nacional", exact: true }).click();
    const exp = await guardarYLeer(page);
    expect(exp.solicitud).toMatchObject({ origenId: null, origen: "Guaranda", servicio: "NACIONAL" });
  });

  test("una ciudad elegida en el mapa guarda su punto y deduce el servicio", async ({ page }) => {
    await page.route("**/api/geocodificacion?q=*", (r) =>
      r.fulfill({
        json: [
          {
            nombre: "Guaranda, Bolívar, Ecuador",
            ciudad: "Guaranda",
            provincia: "Bolívar",
            pais: "Ecuador",
            latitud: -1.5926,
            longitud: -79.0009,
          },
        ],
      }),
    );
    await elegirCliente(page, "Novopan del Ecuador");
    await page.getByRole("button", { name: "Elegir origen en el mapa" }).click();
    const dialogo = page.getByRole("dialog", { name: "Elegir origen en el mapa" });
    await dialogo.getByRole("searchbox", { name: "Buscar origen" }).fill("Guaranda");
    await dialogo.getByRole("button", { name: "Buscar «Guaranda» en el mapa (OpenStreetMap)" }).click();
    await dialogo.getByRole("button", { name: "Guaranda, Bolívar, Ecuador" }).click();
    await dialogo.getByRole("button", { name: "Usar «Guaranda, Ecuador» (no catalogada)" }).click();

    await expect(combo(page, "Origen")).toHaveValue("Guaranda, Ecuador");
    await expect(page.getByText("No está en el catálogo (ubicada en el mapa)")).toBeVisible();
    await elegirLocalidad(page, "Destino", "Quito");
    await expect(page.getByText("Ruta nacional")).toBeVisible();
    await llenarCarga(page);

    const exp = await guardarYLeer(page);
    expect(exp.solicitud).toMatchObject({ origenId: null, servicio: "NACIONAL", origenLatitud: -1.5926 });
  });

  test("cancelar vuelve al tablero sin guardar", async ({ page }) => {
    await page.getByRole("button", { name: "Cancelar" }).click();
    await expect(page).toHaveURL(/\/$/);
  });
});

test.describe("Nueva solicitud · guardar", () => {
  test.beforeEach(async ({ page }) => {
    await entrar(page, ANDREA);
    await page.goto("/solicitudes/nueva");
  });

  test("con todos los datos y un adjunto abre el expediente en Solicitado", async ({ page }) => {
    await elegirCliente(page, "Novopan del Ecuador");
    await elegirLocalidad(page, "Origen", "Manta");
    await elegirLocalidad(page, "Destino", "Cali");
    await page.getByLabel("Dirección de cargue").fill("Planta Novopan, Manta");
    await page.getByLabel("Dirección de entrega").fill("Bodega Yumbo, Cali");
    await page.getByLabel("Exportador / remitente").fill("Novopan del Ecuador S.A.");
    await llenarCarga(page);
    await page.getByLabel("Bultos").fill("138 cajas");
    await page.getByLabel("Valor de la mercancía (USD)").fill("49.905,14");
    await page.getByLabel("Requiere custodia").check();
    await page.getByLabel("Condiciones especiales").fill("No apilar más de 3 niveles.");
    await page.getByRole("radio", { name: "WhatsApp" }).check();
    await page.locator('input[type="file"]').setInputFiles({
      name: "pedido-cliente.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from("%PDF-1.4\n%prueba\n"),
    });
    await expect(page.getByText("pedido-cliente.pdf")).toBeVisible();

    const exp = await guardarYLeer(page);
    expect(exp.solicitud).toMatchObject({
      servicio: "INTERNACIONAL",
      canal: "WHATSAPP",
      pesoKg: "2743.39",
      claseCarga: "FRAGIL",
      requiereCustodia: true,
      bultos: "138 cajas",
    });

    await expect(page).toHaveURL(new RegExp(`/expedientes/${exp.id}$`));
    await expect(page.getByText(exp.numero)).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Solicitado");
    await expect(page.getByText("Requiere custodia")).toBeVisible();
    await expect(page.getByText("No apilar más de 3 niveles.")).toBeVisible();
    await expect(page.getByText("Planta Novopan, Manta")).toBeVisible();
    await expect(page.getByText("pedido-cliente.pdf")).toBeVisible();
  });

  test("con un cliente nuevo lo registra como prospecto", async ({ page }) => {
    const ruc = rucNuevo();
    await page.getByRole("button", { name: "Nuevo", exact: true }).click();
    await page.getByLabel("Razón social").fill("Prospecto Playwright S.A.");
    await page.getByLabel("RUC / Cédula / NIT").fill(ruc);
    await page.getByLabel("Contacto").fill("María Pérez");
    await page.getByRole("textbox", { name: "Teléfono" }).fill("0991234567");
    await page.getByLabel("Correo electrónico").fill("compras@prospecto.test");
    await elegirLocalidad(page, "Origen", "Guayaquil");
    await elegirLocalidad(page, "Destino", "Quito");
    await llenarCarga(page, { clase: "GENERAL" });

    const exp = await guardarYLeer(page);
    expect(exp.cliente).toMatchObject({ identificacion: ruc, estado: "PROSPECTO" });
    await expect(page.getByText("Prospecto").first()).toBeVisible();
  });

  test("se puede corregir mientras está en Solicitado", async ({ page }) => {
    await elegirCliente(page, "Novopan del Ecuador");
    await elegirLocalidad(page, "Origen", "Manta");
    await elegirLocalidad(page, "Destino", "Cali");
    await llenarCarga(page);
    const exp = await guardarYLeer(page);
    await expect(page).toHaveURL(new RegExp(`/expedientes/${exp.id}$`));

    await page.getByRole("button", { name: "Editar solicitud" }).click();
    await page.getByLabel("Tonelaje (peso bruto, kg)").fill("0");
    await guardar(page).click();
    await expect(error(page, "Indique el tonelaje en kg")).toBeVisible();

    await page.getByLabel("Tonelaje (peso bruto, kg)").fill("3.100");
    const respuesta = page.waitForResponse(
      (r) => r.request().method() === "PUT" && r.url().endsWith(`/api/expedientes/${exp.id}/solicitud`),
    );
    await guardar(page).click();
    const corregido = await (await respuesta).json();
    expect(Number(corregido.solicitud.pesoKg)).toBe(3100);
    await expect(page.getByText("3.100 kg").first()).toBeVisible();
    await expect(page.getByRole("button", { name: "Editar solicitud" })).toBeVisible();
  });
});

test.describe("Editar solicitud con fecha de cargue vencida", () => {
  // pila.ts deja el expediente de ejemplo (el 1) con la fecha de cargue en el pasado; un stack externo no.
  test.skip(!!process.env.WEB_URL, "El stack externo no trae la fecha vencida del expediente de ejemplo");

  test("conserva la fecha vieja al guardar otros cambios y no deja fijar otra en el pasado", async ({
    page,
    request,
  }) => {
    const ejemplo = await llamar(request, ANDREA, "GET", "/expedientes/1");
    expect(ejemplo.numero).toMatch(/-0001$/);
    const original: string = ejemplo.solicitud.fechaCargue;
    expect(original < enDias(0)).toBe(true);

    await entrar(page, ANDREA);
    await page.goto("/expedientes/1");
    await page.getByRole("button", { name: "Editar solicitud" }).click();
    await expect(page.getByLabel("Fecha estimada de cargue")).toHaveValue(original);

    // Cambiar solo los bultos: la fecha vieja se conserva y la API lo acepta.
    await page.getByLabel("Bultos").fill("140 cajas");
    const respuesta = page.waitForResponse(
      (r) => r.request().method() === "PUT" && r.url().endsWith("/api/expedientes/1/solicitud"),
    );
    await guardar(page).click();
    const guardada = await respuesta;
    expect(guardada.status(), await guardada.text()).toBe(200);
    expect((await guardada.json()).solicitud).toMatchObject({ fechaCargue: original, bultos: "140 cajas" });

    // Fijar otra fecha en el pasado sí se rechaza, sin llamar a la API.
    await page.getByRole("button", { name: "Editar solicitud" }).click();
    let enviada = false;
    page.on("request", (r) => {
      if (r.method() === "PUT" && r.url().endsWith("/api/expedientes/1/solicitud")) enviada = true;
    });
    await page.getByLabel("Fecha estimada de cargue").fill(enDias(-1));
    await guardar(page).click();
    await expect(error(page, "La fecha de cargue no puede estar en el pasado")).toBeVisible();
    expect(enviada).toBe(false);

    // La API también la rechaza si se la saltan.
    const s = ejemplo.solicitud;
    const res = await request.fetch("/api/expedientes/1/solicitud", {
      method: "PUT",
      headers: { "X-User": String(ANDREA.id), "X-Role": ANDREA.rol },
      data: {
        cliente: { id: ejemplo.cliente.id },
        canal: s.canal,
        origenId: s.origenId,
        destinoId: s.destinoId,
        origen: s.origen,
        destino: s.destino,
        fechaCargue: enDias(-1),
        tipoCarga: s.tipoCarga,
        claseCarga: s.claseCarga,
        pesoKg: s.pesoKg,
        volumenM3: s.volumenM3,
      },
    });
    expect(res.status(), await res.text()).toBe(422);
    expect(await res.json()).toMatchObject({
      error: { codigo: "FECHA_CARGUE_PASADA", mensaje: "La fecha de cargue no puede estar en el pasado" },
    });
  });
});

test.describe("Recorrido del expediente", () => {
  test("Comercial registra y cotiza, Operaciones verifica y aprueba", async ({ page, request }) => {
    // 1. Comercial registra la solicitud y pasa a la cotización.
    await entrar(page, ANDREA);
    await page.goto("/solicitudes/nueva");
    await elegirCliente(page, "Novopan del Ecuador");
    await elegirLocalidad(page, "Origen", "Manta");
    await elegirLocalidad(page, "Destino", "Cali");
    await llenarCarga(page, { fecha: enDias(20) });
    const exp = await guardarYLeer(page, page.getByRole("button", { name: "Guardar y cotizar" }));
    await expect(page).toHaveURL(new RegExp(`/expedientes/${exp.id}/cotizacion$`));

    // 2. Arma la cotización con la ruta sugerida, el tipo de vehículo y la forma de pago, y la envía.
    await page.getByRole("button", { name: /Tractocamión \+ furgón cerrado/ }).click();
    await page.getByLabel("Forma de pago (obligatoria)").selectOption({ label: "Crédito 30 días" });
    const guardada = page.waitForResponse(
      (r) => r.request().method() === "PUT" && r.url().endsWith(`/api/expedientes/${exp.id}/cotizacion`),
    );
    await page.getByRole("button", { name: "Guardar cotización" }).click();
    expect((await guardada).ok(), "guarda la cotización").toBe(true);
    await expect(page.getByText("Borrador", { exact: true })).toBeVisible();
    const enviada = page.waitForResponse(
      (r) => r.request().method() === "POST" && r.url().endsWith("/cotizacion/envio"),
    );
    await page.getByRole("button", { name: "Enviar al cliente" }).click();
    const envio = await enviada;
    expect(envio.ok(), await envio.text()).toBe(true);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Cotizado");

    // 3. Operaciones elige una unidad y un chofer que cumplen y guarda la verificación.
    await entrar(page, MARCO);
    await page.goto(`/expedientes/${exp.id}/verificacion`);
    const ver = await llamar(request, MARCO, "GET", `/expedientes/${exp.id}/verificacion`);
    const unidad = ver.unidades.find((u: { resultado: string }) => u.resultado === "CUMPLE");
    const chofer = ver.choferes.find((c: { resultado: string }) => c.resultado === "CUMPLE");
    expect(unidad && chofer, "la semilla trae una unidad y un chofer que cumplen").toBeTruthy();
    await page.getByRole("button", { name: `Seleccionar ${unidad.placaTracto}` }).click();
    await page.getByRole("button", { name: `Seleccionar ${chofer.nombre}`, exact: true }).click();
    const asignada = page.waitForResponse((r) => r.request().method() === "PUT" && r.url().endsWith("/asignacion"));
    await page.getByRole("button", { name: "Guardar verificación" }).click();
    expect((await asignada).ok()).toBe(true);

    // 4. Aprueba: el expediente queda Aprobado.
    await page.goto(`/expedientes/${exp.id}/aprobacion`);
    await page.getByRole("button", { name: "Aprobar solicitud" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Aprobado");
    const final = await llamar(request, MARCO, "GET", `/expedientes/${exp.id}`);
    expect(final.estado).toBe("APROBADO");
  });

  test("Gerencia rechaza una solicitud cotizada con un motivo válido", async ({ page, request }) => {
    const exp = await crearCotizada(request);

    await entrar(page, JOHANN);
    await page.goto(`/expedientes/${exp.id}/aprobacion`);
    await page.getByRole("button", { name: "Rechazar solicitud" }).click();
    const dialogo = page.getByRole("dialog", { name: "Rechazar la solicitud" });
    await dialogo.getByLabel("Motivo").fill("no");
    await dialogo.getByRole("button", { name: "Rechazar", exact: true }).click();
    await expect(dialogo.getByRole("alert")).toBeVisible();

    await dialogo.getByLabel("Motivo").fill("No hay unidad con habilitación CAN para la fecha");
    await dialogo.getByRole("button", { name: "Rechazar", exact: true }).click();
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Rechazado");
    await expect(page.getByText("No hay unidad con habilitación CAN para la fecha").first()).toBeVisible();
  });

  test("un rol sin permiso no registra solicitudes", async ({ page }) => {
    await entrar(page, MARCO);
    await page.goto("/solicitudes/nueva");
    await expect(page.getByText("Su rol no registra solicitudes.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Guardar", exact: true })).toHaveCount(0);
  });
});
