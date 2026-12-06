import { expect, type Page, test } from "@playwright/test";
import {
  ANDREA,
  elegirCliente,
  elegirLocalidad,
  enDias,
  entrar,
  guardarYLeer,
  JOHANN,
  llamar,
  llenarCarga,
  MARCO,
} from "./ayudantes";

// El expediente de punta a punta, todo por las pantallas y con los tres roles:
// Comercial registra la solicitud, la cotiza, la envía y adjunta la aceptación del cliente;
// Operaciones verifica la unidad y el chofer; Gerencia aprueba la solicitud.
// Para mirarlo: bun run e2e:ui, o en el navegador y despacio:
//   E2E_LENTO=600 bunx playwright test e2e/flujo-completo.spec.ts --headed

const encabezado = (page: Page) => page.getByRole("heading", { level: 1 });

/** Espera la respuesta de la acción y comprueba que salió bien. */
async function esperar(page: Page, metodo: string, fin: string, accion: () => Promise<unknown>) {
  const respuesta = page.waitForResponse((r) => r.request().method() === metodo && r.url().endsWith(fin));
  await accion();
  const r = await respuesta;
  expect(r.ok(), `${metodo} ${fin}: ${await r.text()}`).toBe(true);
  return r.json();
}

test.beforeEach(async ({ page }) => {
  // Sin mosaicos de OpenStreetMap: la prueba no depende de internet.
  await page.route("https://tile.openstreetmap.org/**", (r) => r.abort());
});

test("flujo completo: solicitud, cotización, aceptación, verificación y aprobación", async ({ page, request }) => {
  test.slow();

  await test.step("Comercial registra la solicitud y pasa a cotizar", async () => {
    await entrar(page, ANDREA);
    await page.goto("/solicitudes/nueva");
    await elegirCliente(page, "Novopan del Ecuador");
    await elegirLocalidad(page, "Origen", "Manta");
    await elegirLocalidad(page, "Destino", "Cali");
    await llenarCarga(page, { fecha: enDias(20), tipo: "Tableros aglomerados", clase: "GENERAL" });
    await expect(page.getByText(/Manta → Cali/).first()).toBeVisible();
  });
  const exp = await guardarYLeer(page, page.getByRole("button", { name: "Guardar y cotizar" }));
  await expect(page).toHaveURL(new RegExp(`/expedientes/${exp.id}/cotizacion$`));
  await expect(encabezado(page)).toContainText("Solicitado");

  await test.step("Arma la cotización: vehículo, rubros, vigencia y forma de pago", async () => {
    await expect(page.getByText("Cotización (nueva)")).toBeVisible();
    await page.getByRole("button", { name: /Tractocamión \+ furgón cerrado/ }).click();
    await expect(page.getByText("Tarifa autorizada USD 1.830,00")).toBeVisible();
    const descripciones = page.getByRole("textbox", { name: "Descripción del rubro" });
    await expect(descripciones.first()).toHaveValue("Cargue y descargue");
    await page.getByRole("textbox", { name: "Valor unitario" }).first().fill("150");
    await page
      .getByRole("group", { name: "Sugerencias para vigencia" })
      .getByRole("button", { name: "30 días" })
      .click();
    await page.getByLabel("Forma de pago (obligatoria)").selectOption({ label: "Crédito 30 días" });
  });

  const guardada = await test.step("Guarda la cotización en borrador", () =>
    esperar(page, "PUT", `/expedientes/${exp.id}/cotizacion`, () =>
      page.getByRole("button", { name: "Guardar cotización" }).click(),
    ));
  const cot = guardada.cotizacion;
  expect(cot).toMatchObject({ estado: "BORRADOR", vigenciaDias: 30, formaPago: "Crédito 30 días" });
  await expect(page.getByText("Borrador", { exact: true })).toBeVisible();

  await test.step("Revisa la vista previa y la envía al cliente", async () => {
    await page.getByRole("button", { name: "Vista previa PDF" }).click();
    const vista = page.getByRole("dialog");
    await expect(vista.getByText(`COTIZACIÓN N.º ${cot.numero}`)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(vista).toBeHidden();
    await esperar(page, "POST", "/cotizacion/envio", () =>
      page.getByRole("button", { name: "Enviar al cliente" }).click(),
    );
    await expect(encabezado(page)).toContainText("Cotizado");
    await expect(page.getByText("Enviada", { exact: true })).toBeVisible();
  });

  await test.step("Adjunta la aceptación del cliente", async () => {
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
  });

  await test.step("La aprobación lista lo que falta: verificar el transportista", async () => {
    await page.goto(`/expedientes/${exp.id}/aprobacion`);
    const antes = page.getByRole("listitem").filter({ hasText: /^(Cumplido|Pendiente):/ });
    await expect(antes.filter({ hasText: "Cotización enviada al cliente" })).toContainText("Cumplido");
    await expect(antes.filter({ hasText: "Unidad verificada" })).toContainText("Pendiente");
    await expect(antes.filter({ hasText: "Chofer verificado" })).toContainText("Pendiente");
    await expect(antes.filter({ hasText: "Quien aprueba no es quien creó" })).toContainText(ANDREA.nombre);
    await expect(page.getByRole("button", { name: "Aprobar solicitud" })).toHaveCount(0);
  });

  await test.step("Operaciones verifica la unidad y el chofer", async () => {
    await entrar(page, MARCO);
    await page.goto(`/expedientes/${exp.id}/verificacion`);
    const ver = await llamar(request, MARCO, "GET", `/expedientes/${exp.id}/verificacion`);
    const unidad = ver.unidades.find((u: { resultado: string }) => u.resultado === "CUMPLE");
    const chofer = ver.choferes.find((c: { resultado: string }) => c.resultado === "CUMPLE");
    expect(unidad && chofer, "la semilla trae una unidad y un chofer que cumplen").toBeTruthy();
    await page.getByRole("button", { name: `Seleccionar ${unidad.placaTracto}` }).click();
    await page.getByRole("button", { name: `Seleccionar ${chofer.nombre}`, exact: true }).click();
    await esperar(page, "PUT", "/asignacion", () => page.getByRole("button", { name: "Guardar verificación" }).click());
  });

  await test.step("Gerencia aprueba la solicitud", async () => {
    await entrar(page, JOHANN);
    await page.goto(`/expedientes/${exp.id}/aprobacion`);
    const antes = page.getByRole("listitem").filter({ hasText: /^(Cumplido|Pendiente):/ });
    await expect(antes).toHaveCount(4);
    await expect(antes.filter({ hasText: /^Pendiente/ })).toHaveCount(0);
    await esperar(page, "POST", `/expedientes/${exp.id}/aprobacion`, () =>
      page.getByRole("button", { name: "Aprobar solicitud" }).click(),
    );
    await expect(encabezado(page)).toContainText("Aprobado");
    await expect(page.getByText("Solicitud aprobada")).toBeVisible();
  });

  const final = await llamar(request, JOHANN, "GET", `/expedientes/${exp.id}`);
  // Flete 1.830 + cargue 150, internacional (IVA 0 %).
  expect(final).toMatchObject({ estado: "APROBADO", cotizacion: { estado: "ACEPTADA", total: "1980.00" } });
});
