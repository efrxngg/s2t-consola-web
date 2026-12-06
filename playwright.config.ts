import { availableParallelism, freemem } from "node:os";
import { defineConfig, devices } from "@playwright/test";

// Por defecto las pruebas levantan su propio stack (e2e/pila.ts): la API con una base nueva sembrada
// hoy, el BFF y la web en puertos 3102, 3101 y 5190, sin tocar la base de desarrollo. La API y el BFF
// se buscan en las carpetas hermanas (o en S2T_API_DIR y S2T_BFF_DIR).
// Con WEB_URL se usa un stack ya levantado; ojo: sus datos (vencimientos, rutas) deben estar al día.
// E2E_PUERTO_WEB, E2E_PUERTO_BFF y E2E_PUERTO_API cambian los puertos, p. ej. para correr la serie
// mientras el modo --ui tiene levantado el suyo.
const externo = process.env.WEB_URL;
const puerto = {
  web: process.env.E2E_PUERTO_WEB ?? "5190",
  bff: process.env.E2E_PUERTO_BFF ?? "3101",
  api: process.env.E2E_PUERTO_API ?? "3102",
};
process.env.E2E_PUERTO_API = puerto.api;
process.env.E2E_PUERTO_BFF = puerto.bff;
const WEB_URL = externo ?? `http://localhost:${puerto.web}`;

// Workers según la máquina: la mitad de los núcleos, sin pasar de uno por cada 700 MB libres
// (cada worker abre su Chromium y carga la web sin empaquetar desde Vite). --workers lo cambia.
const MB_POR_WORKER = 700;
const workers = Math.max(
  1,
  Math.min(Math.floor(availableParallelism() / 2), Math.floor(freemem() / 1024 ** 2 / MB_POR_WORKER)),
);

export default defineConfig({
  testDir: "e2e",
  testMatch: "**/*.spec.ts",
  outputDir: "test-results",
  fullyParallel: true,
  workers,
  // Con E2E_LENTO las acciones se espacian: el límite por prueba crece para no cortarla.
  timeout: process.env.E2E_LENTO ? 10 * 60_000 : 60_000,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"], ["html", { open: "never", outputFolder: "playwright-report" }]],
  use: {
    baseURL: WEB_URL,
    locale: "es-EC",
    timezoneId: "America/Guayaquil",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    // E2E_LENTO=600 espera 600 ms entre acciones: para mirar una prueba con --headed.
    launchOptions: { slowMo: Number(process.env.E2E_LENTO ?? 0) },
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: externo
    ? undefined
    : [
        { command: "bun e2e/pila.ts api", url: `http://localhost:${puerto.api}/salud`, reuseExistingServer: false },
        { command: "bun e2e/pila.ts bff", url: `http://localhost:${puerto.bff}/api/salud`, reuseExistingServer: false },
        {
          command: "bun run dev",
          url: WEB_URL,
          reuseExistingServer: false,
          env: { PORT: puerto.web, BFF_URL: `http://localhost:${puerto.bff}` },
        },
      ],
});
