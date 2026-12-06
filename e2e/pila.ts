// Levanta la API o el BFF para las pruebas de Playwright, aparte del stack de desarrollo:
// otros puertos y una base nueva sembrada hoy (las fechas de la semilla dependen del día).
// Tras la semilla, el expediente de ejemplo queda con la fecha de cargue en el pasado: sirve para
// probar la edición de una solicitud vieja.
// Uso (lo llama playwright.config.ts): bun e2e/pila.ts api|bff
import { Database } from "bun:sqlite";
import { mkdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

// Los fija playwright.config.ts (E2E_PUERTO_API y E2E_PUERTO_BFF) para poder correr dos a la vez.
const PUERTOS = { api: Number(process.env.E2E_PUERTO_API ?? 3102), bff: Number(process.env.E2E_PUERTO_BFF ?? 3101) };

const cual = process.argv[2];
const raiz = resolve(import.meta.dir, "..", "..");
const datos = join(tmpdir(), `s2t-e2e-${PUERTOS.api}`);

/** Fecha AAAA-MM-DD en Ecuador, `n` días antes de hoy. */
function haceDias(n: number) {
  const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Guayaquil" }).format(new Date());
  const d = new Date(`${hoy}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - n);
  return d.toISOString().slice(0, 10);
}

function correr(cmd: string[], cwd: string, env: Record<string, string>) {
  return Bun.spawn(cmd, { cwd, env: { ...process.env, ...env }, stdout: "inherit", stderr: "inherit" });
}

if (cual === "api") {
  const carpeta = process.env.S2T_API_DIR ?? join(raiz, "s2t-transporte-api");
  rmSync(datos, { recursive: true, force: true });
  mkdirSync(datos, { recursive: true });
  const env = {
    PORT: String(PUERTOS.api),
    DATABASE_URL: `file:${join(datos, "transporte.db").replaceAll("\\", "/")}`,
    ADJUNTOS_DIR: join(datos, "adjuntos"),
  };
  const semilla = correr(["bun", "scripts/seed.ts"], carpeta, env);
  if ((await semilla.exited) !== 0) process.exit(1);
  // fechaCargue del ejemplo en el pasado: prueba la edición de una solicitud vieja.
  const db = new Database(join(datos, "transporte.db"));
  const r = db
    .query(
      "UPDATE exp_solicitudes SET fecha_cargue = ? WHERE expediente_id = (SELECT id FROM exp_expedientes WHERE numero LIKE 'EXP-%-0001')",
    )
    .run(haceDias(3));
  db.close();
  if (r.changes !== 1) {
    console.error("No se pudo dejar en el pasado la fecha del expediente de ejemplo");
    process.exit(1);
  }
  process.exit(await correr(["bun", "src/apps/transporte/backend/server.ts"], carpeta, env).exited);
} else if (cual === "bff") {
  const carpeta = process.env.S2T_BFF_DIR ?? join(raiz, "s2t-consola-bff");
  process.exit(
    await correr(["bun", "src/server.ts"], carpeta, {
      PORT: String(PUERTOS.bff),
      TRANSPORTE_API_URL: `http://localhost:${PUERTOS.api}`,
    }).exited,
  );
} else {
  console.error("Uso: bun e2e/pila.ts api|bff");
  process.exit(1);
}
