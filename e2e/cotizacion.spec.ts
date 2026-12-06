import { expect, type Page, test } from "@playwright/test";
import { ANDREA, crearSolicitud, entrar, JOHANN, llamar, MARCO } from "./ayudantes";

// La cotización completa en el navegador (R04–R10, R27): rubros y totales, forma de pago con recargo,
// vigencia, vista previa, envío y aceptación del cliente; el valor manual que aprueba Gerencia y la
// ruta especial cuyo recorrido propone Operaciones. Uso: bun run e2e (o e2e:ui para el modo UI)

const encabezado = (page: Page) => page.getByRole("heading", { level: 1 });
const descripciones = (page: Page) => page.getByRole("textbox", { name: "Descripción del rubro" });
const cantidades = (page: Page) => page.getByRole("textbox", { name: "Cantidad" });
const valores = (page: Page) => page.getByRole("textbox", { name: "Valor unitario" });
const guardarCotizacion = (page: Page) => page.getByRole("button", { name: /^(Guardar cotización|Guardar cambios)$/ });

/** Espera la respuesta de la API a lo que dispara `accion` y la devuelve como JSON. */
async function esperar(page: Page, metodo: string, fin: string, accion: () => Promise<void>) {
  const respuesta = page.waitForResponse((r) => r.request().method() === metodo && r.url().endsWith(fin));
  await accion();
  const r = await respuesta;
  expect(r.ok(), `${metodo} ${fin}: ${await r.text()}`).toBe(true);
  return r.json();
}

test.beforeEach(async ({ page }) => {
  await page.route("https://tile.openstreetmap.org/**", (r) => r.abort());
});

test("cotización completa: rubros, recargo, vigencia, vista previa, envío y aceptación del cliente", async ({
  page,
  request,
}) => {
  // Una forma de pago de contado con recargo financiero: sin crédito, vale para todos los clientes.
  const pago = `Tarjeta ${Date.now() % 100000}`;
  await llamar(request, JOHANN, "POST", "/condiciones-pago", {
    nombre: pago,
    dias: 0,
    recargoPorcentaje: "3.5",
    codigoSri: "19",
  });
  const exp = await crearSolicitud(request, { origen: "Manta", destino: "Cali", clase: "FRAGIL", custodia: true });

  await entrar(page, ANDREA);
  await page.goto(`/expedientes/${exp.id}/cotizacion`);
  await expect(page.getByText("Cotización (nueva)")).toBeVisible();

  // Lo que viene de la solicitud no se vuelve a escribir.
  await expect(page.getByText("Novopan del Ecuador S.A.").first()).toBeVisible();
  await expect(page.getByText("2.743,39 kg").first()).toBeVisible();
  await expect(
    page.getByRole("group", { name: "Rutas autorizadas" }).getByRole("button", { name: /Manta → Cali/ }),
  ).toHaveAttribute("aria-pressed", "true");

  // Tipo de vehículo con tarifa autorizada.
  await page.getByRole("button", { name: /Tractocamión \+ furgón cerrado/ }).click();
  await expect(page.getByText("Tarifa autorizada USD 1.830,00")).toBeVisible();

  // Rubros del formato: con custodia, se sugieren cargue, custodia y otros servicios.
  await expect(descripciones(page)).toHaveCount(3);
  await expect(descripciones(page).nth(0)).toHaveValue("Cargue y descargue");
  await expect(descripciones(page).nth(1)).toHaveValue("Custodia");
  await expect(descripciones(page).nth(2)).toHaveValue("Otros servicios");
  await valores(page).nth(0).fill("150");
  await cantidades(page).nth(1).fill("2");
  await valores(page).nth(1).fill("120,50");
  await page.getByRole("button", { name: "Quitar rubro" }).nth(2).click();
  await page.getByRole("button", { name: "Agregar rubro" }).click();
  await descripciones(page).nth(2).fill("Seguro de mercancías");
  await valores(page).nth(2).fill("217,09");

  // Un rubro incoherente no deja guardar.
  await cantidades(page).nth(0).fill("0");
  await expect(page.getByRole("alert").filter({ hasText: "La cantidad" })).toBeVisible();
  await expect(guardarCotizacion(page)).toBeDisabled();
  await cantidades(page).nth(0).fill("1");
  await expect(guardarCotizacion(page)).toBeEnabled();

  // Condiciones comerciales: la vigencia se elige de las sugerencias y la forma de pago trae recargo.
  await page.getByRole("group", { name: "Sugerencias para vigencia" }).getByRole("button", { name: "30 días" }).click();
  await expect(page.getByLabel("Vigencia (días calendario)")).toHaveValue("30");
  const formaPago = page.getByLabel("Forma de pago (obligatoria)");
  const opcion = formaPago.locator("option", { hasText: pago });
  await expect(opcion).toHaveText(/\(\+3,5\d* %\)/);
  await formaPago.selectOption((await opcion.getAttribute("value")) ?? "");
  await expect(page.getByText(new RegExp(`Recargo financiero \\(${pago}, 3,5\\d* %\\)`))).toBeVisible();
  await expect(page.getByText("transporte internacional")).toBeVisible();

  // 1.830 + 150 + 2 × 120,50 + 217,09 = 2.438,09; con 3,5 % de recargo y IVA 0 %: 2.523,42.
  const guardado = await esperar(page, "PUT", `/expedientes/${exp.id}/cotizacion`, () =>
    guardarCotizacion(page).click(),
  );
  const cot = guardado.cotizacion;
  expect(cot.lineas.map((l: { descripcion: string; total: string }) => [l.descripcion, l.total])).toEqual([
    ["Cargue y descargue", "150.00"],
    ["Custodia", "241.00"],
    ["Seguro de mercancías", "217.09"],
  ]);
  expect(cot).toMatchObject({ vigenciaDias: 30, formaPago: pago, total: "2523.42" });
  await expect(page.getByText("Borrador", { exact: true })).toBeVisible();
  await expect(page.getByText(cot.numero).first()).toBeVisible();
  await expect(page.getByText("USD 2.523,42").first()).toBeVisible();

  // Vista previa con el formato de la empresa.
  await page.getByRole("button", { name: "Vista previa PDF" }).click();
  const vista = page.getByRole("dialog");
  await expect(vista.getByText(`COTIZACIÓN N.º ${cot.numero}`)).toBeVisible();
  await expect(vista.getByText("Seguro de mercancías")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(vista).toBeHidden();

  // Se envía: el expediente pasa a Cotizado y espera la respuesta del cliente.
  await esperar(page, "POST", "/cotizacion/envio", () =>
    page.getByRole("button", { name: "Enviar al cliente" }).click(),
  );
  await expect(encabezado(page)).toContainText("Cotizado");
  await expect(page.getByText("Enviada", { exact: true })).toBeVisible();

  await page
    .getByText("Adjuntar aceptación (PDF o .eml)")
    .locator("..")
    .locator('input[type="file"]')
    .setInputFiles({
      name: "aceptacion-novopan.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from("%PDF-1.4\n%aceptacion\n"),
    });
  await expect(page.getByText(`Aceptada · registrada por ${ANDREA.nombre}`)).toBeVisible();
  const final = await llamar(request, ANDREA, "GET", `/expedientes/${exp.id}`);
  expect(final.cotizacion.estado).toBe("ACEPTADA");
});

test("sin tarifa vigente el valor manual pasa por Gerencia antes de enviarse", async ({ page, request }) => {
  const exp = await crearSolicitud(request, { origen: "Manta", destino: "Cali" });

  await entrar(page, ANDREA);
  await page.goto(`/expedientes/${exp.id}/cotizacion`);
  await page.getByRole("button", { name: /Tractocamión \+ plataforma/ }).click();
  await expect(page.getByText("Sin tarifa vigente para esta ruta y tipo: valor manual")).toBeVisible();
  await page.getByLabel("Valor manual del flete").fill("2.100");
  await page.getByLabel("Forma de pago (obligatoria)").selectOption({ label: "Crédito 30 días" });
  const guardado = await esperar(page, "PUT", `/expedientes/${exp.id}/cotizacion`, () =>
    guardarCotizacion(page).click(),
  );
  expect(guardado.cotizacion).toMatchObject({
    valorManual: true,
    valorAjustado: "2100.00",
    aprobacionManual: "PENDIENTE",
  });
  await expect(page.getByText("Pendiente", { exact: true })).toBeVisible();
  // Mientras Gerencia no apruebe, la API no deja enviarla.
  const rechazo = page.waitForResponse((r) => r.request().method() === "POST" && r.url().endsWith("/cotizacion/envio"));
  await page.getByRole("button", { name: "Enviar al cliente" }).click();
  expect((await rechazo).ok()).toBe(false);
  await expect(encabezado(page)).toContainText("Solicitado");

  // Gerencia: rechazar pide una nota; aprueba el valor.
  await entrar(page, JOHANN);
  await page.goto(`/expedientes/${exp.id}/cotizacion`);
  await expect(page.getByText("Valor propuesto: USD 2.100,00")).toBeVisible();
  await page.getByRole("button", { name: "Rechazar" }).click();
  await expect(page.getByText(/^Nota del rechazo:/)).toBeVisible();
  await esperar(page, "POST", "/cotizacion/valor-manual", () =>
    page.getByRole("button", { name: "Aprobar valor" }).click(),
  );
  await expect(page.getByText(`Aprobado por ${JOHANN.nombre}`)).toBeVisible();

  // Comercial ya puede enviarla.
  await entrar(page, ANDREA);
  await page.goto(`/expedientes/${exp.id}/cotizacion`);
  await expect(page.getByText(`Valor aprobado por Gerencia (${JOHANN.nombre})`)).toBeVisible();
  await esperar(page, "POST", "/cotizacion/envio", () =>
    page.getByRole("button", { name: "Enviar al cliente" }).click(),
  );
  await expect(encabezado(page)).toContainText("Cotizado");
  const final = await llamar(request, ANDREA, "GET", `/expedientes/${exp.id}`);
  expect(final.cotizacion).toMatchObject({ estado: "ENVIADA", total: "2100.00" });
});

test("ruta especial: Operaciones propone el recorrido, Gerencia lo aprueba y Comercial la envía", async ({
  page,
  request,
}) => {
  // Loja → Tulcán no tiene ruta autorizada: se cotiza como ruta especial.
  const exp = await crearSolicitud(request, { origen: "Loja", destino: "Tulcán" });

  await entrar(page, ANDREA);
  await page.goto(`/expedientes/${exp.id}/cotizacion`);
  await expect(page.getByText("Ruta especial: el flete lo propone Operaciones con el recorrido")).toBeVisible();
  await page.getByLabel("Forma de pago (obligatoria)").selectOption({ label: "Crédito 30 días" });
  await esperar(page, "PUT", `/expedientes/${exp.id}/cotizacion`, () => guardarCotizacion(page).click());
  await expect(
    page.getByText("Operaciones debe definir el recorrido real antes de que Gerencia apruebe la ruta."),
  ).toBeVisible();

  // Operaciones define el recorrido con el equipo y el flete.
  await entrar(page, MARCO);
  await page.goto(`/expedientes/${exp.id}/cotizacion`);
  await page.getByRole("button", { name: "Definir recorrido…" }).click();
  const formulario = page.getByRole("dialog", { name: `Recorrido de la ruta especial de ${exp.numero}` });
  await formulario.getByLabel("Distancia (km)").fill("820");
  await formulario.getByLabel("Tránsito (días)").fill("2");
  await formulario.getByLabel("Tipo de vehículo").selectOption({ label: "Camión turbo" });
  await formulario.getByLabel("Flete (USD)").fill("1.250");
  await esperar(page, "PUT", "/cotizacion/recorrido", () =>
    formulario.getByRole("button", { name: "Proponer a Gerencia" }).click(),
  );
  await expect(formulario).toBeHidden();
  await expect(page.getByText(`Propuesto por ${MARCO.nombre}`)).toBeVisible();
  await expect(page.getByText("USD 1.250,00").first()).toBeVisible();

  // Gerencia fija el IVA nacional (la semilla lo deja sin definir) y aprueba la ruta solo para esta cotización.
  await llamar(request, JOHANN, "PUT", "/impuestos/NACIONAL", { porcentaje: "15" });
  await entrar(page, JOHANN);
  await page.goto(`/expedientes/${exp.id}/cotizacion`);
  await page.getByRole("button", { name: "Aprobar…" }).click();
  const aprobar = page.getByRole("dialog", { name: `Aprobar la ruta especial de ${exp.numero}` });
  await expect(aprobar.getByRole("radio", { name: /Solo esta cotización/ })).toBeChecked();
  await esperar(page, "POST", "/cotizacion/valor-manual", () =>
    aprobar.getByRole("button", { name: "Aprobar" }).click(),
  );
  await expect(page.getByText(`Aprobado por ${JOHANN.nombre}`)).toBeVisible();

  // Comercial la envía con el flete propuesto.
  await entrar(page, ANDREA);
  await page.goto(`/expedientes/${exp.id}/cotizacion`);
  await expect(page.getByText(`Valor aprobado por Gerencia (${JOHANN.nombre})`)).toBeVisible();
  await expect(page.getByRole("row", { name: /Servicio de transporte Loja – Tulcán · camión turbo/ })).toContainText(
    "1.250,00",
  );
  await esperar(page, "POST", "/cotizacion/envio", () =>
    page.getByRole("button", { name: "Enviar al cliente" }).click(),
  );
  await expect(encabezado(page)).toContainText("Cotizado");
  const final = await llamar(request, ANDREA, "GET", `/expedientes/${exp.id}`);
  // 1.250 de flete más 15 % de IVA nacional.
  expect(final.cotizacion).toMatchObject({ estado: "ENVIADA", valorAjustado: "1250.00", total: "1437.50" });
  expect([final.cotizacion.ruta.tramos[0], final.cotizacion.ruta.tramos.at(-1)]).toEqual(["Loja", "Tulcán"]);
});
