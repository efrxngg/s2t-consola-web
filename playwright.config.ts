import { defineConfig, devices } from "@playwright/test";

// Por defecto las pruebas levantan su propio stack (e2e/pila.ts): la API con una base nueva sembrada
// hoy, el BFF y la web en puertos 3102, 3101 y 5190, sin tocar la base de desarrollo. La API y el BFF
// se buscan en las carpetas hermanas (o en S2T_API_DIR y S2T_BFF_DIR).
// Con WEB_URL se usa un stack ya levantado; ojo: sus datos (vencimientos, rutas) deben estar al día.
const externo = process.env.WEB_URL;
const WEB_URL = externo ?? "http://localhost:5190";

export default defineConfig({
  testDir: "e2e",
  testMatch: "**/*.spec.ts",
  outputDir: "test-results",
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"], ["html", { open: "never", outputFolder: "playwright-report" }]],
  use: {
    baseURL: WEB_URL,
    locale: "es-EC",
    timezoneId: "America/Guayaquil",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: externo
    ? undefined
    : [
        { command: "bun e2e/pila.ts api", url: "http://localhost:3102/salud", reuseExistingServer: false },
        { command: "bun e2e/pila.ts bff", url: "http://localhost:3101/api/salud", reuseExistingServer: false },
        {
          command: "bun run dev",
          url: WEB_URL,
          reuseExistingServer: false,
          env: { PORT: "5190", BFF_URL: "http://localhost:3101" },
        },
      ],
});
