// Recorre el flujo del MVP contra el stack levantado (API + BFF), como lo haría la consola:
// Comercial registra y cotiza, Operaciones verifica y aprueba, y se prueban los bloqueos.
// Uso: bun e2e/flujo.ts   (BFF_URL=http://localhost:3001 por defecto; la API debe tener la semilla)

const BFF = `${process.env.BFF_URL ?? "http://localhost:3001"}/api`;
// Los usuarios y la contraseña son los de la semilla de la API.
const CLAVE = process.env.SEED_CLAVE ?? "Transporte2026";
const COMERCIAL = { correo: "comercial@transbolivariana.test", rol: "COMERCIAL" };
const OPERACIONES = { correo: "operaciones@transbolivariana.test", rol: "OPERACIONES" };
const ASISTENTE_OPERACIONES = { correo: "asistente@transbolivariana.test", rol: "OPERACIONES" };
const ASISTENTE_COMERCIAL = { correo: "asistente@transbolivariana.test", rol: "COMERCIAL" };
const GERENCIA = { correo: "gerencia@transbolivariana.test", rol: "GERENCIA" };

type Quien = { correo: string; rol: string };
let fallos = 0;

const tokens = new Map<string, string>();

/** Token de acceso de OAuth 2.0 (grant password) de ese usuario con ese rol. */
async function tokenDe(quien: Quien) {
  const llave = `${quien.correo}|${quien.rol}`;
  let token = tokens.get(llave);
  if (!token) {
    const res = await fetch(`${BFF}/oauth/token`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        grant_type: "password",
        username: quien.correo,
        password: CLAVE,
        scope: `rol:${quien.rol}`,
      }),
    });
    if (!res.ok) throw new Error(`No se pudo iniciar sesión como ${quien.correo}: ${await res.text()}`);
    token = ((await res.json()) as { access_token: string }).access_token;
    tokens.set(llave, token);
  }
  return token;
}

async function llamar(quien: Quien | null, metodo: string, ruta: string, cuerpo?: unknown) {
  const headers: Record<string, string> = {};
  if (quien) headers.Authorization = `Bearer ${await tokenDe(quien)}`;
  if (cuerpo !== undefined) headers["Content-Type"] = "application/json";
  const res = await fetch(`${BFF}${ruta}`, {
    method: metodo,
    headers,
    body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
  });
  // biome-ignore lint/suspicious/noExplicitAny: el script lee respuestas JSON arbitrarias
  const json: any = await res.json().catch(() => null);
  return { status: res.status, json };
}

function comprobar(descripcion: string, ok: boolean, detalle?: unknown) {
  console.log(`${ok ? "✔" : "✘"} ${descripcion}`);
  if (!ok) {
    fallos++;
    if (detalle !== undefined) console.log("   ", JSON.stringify(detalle).slice(0, 300));
  }
}

function enDias(dias: number) {
  const d = new Date();
  d.setDate(d.getDate() + dias);
  return d.toISOString().slice(0, 10);
}

// Origen y destino del catálogo de localidades: el servicio se deduce de los países.
const lugares = (await llamar(COMERCIAL, "GET", "/localidades?activas=true")).json as { id: number; ciudad: string }[];
const lugar = (ciudad: string) => lugares.find((l) => l.ciudad === ciudad)?.id;
comprobar("El catálogo de localidades trae Manta y Cali", !!lugar("Manta") && !!lugar("Cali"));

const solicitud = {
  cliente: { id: 1 },
  canal: "CORREO",
  origenId: lugar("Manta"),
  destinoId: lugar("Cali"),
  direccionEntrega: "Bodega Yumbo, Cali",
  fechaCargue: enDias(10),
  tipoCarga: "Pegamentos varios",
  claseCarga: "FRAGIL",
  pesoKg: "2743.39",
  volumenM3: "42",
  bultos: "138 cajas",
  valorMercancia: "49905.14",
};
const cotizacion = {
  rutaId: 1,
  tipoVehiculoId: 1,
  lineas: [{ descripcion: "Seguro de mercancías", cantidad: "1", valorUnitario: "217.09" }],
  vigenciaDias: 15,
  formaPago: "Crédito 30 días",
};

comprobar("Sin token de acceso el BFF rechaza", (await llamar(null, "GET", "/tablero")).status === 401);

const exp = await llamar(COMERCIAL, "POST", "/expedientes", solicitud);
comprobar("Comercial registra la solicitud y abre el expediente", exp.status === 201, exp.json);
const id = exp.json?.id;
comprobar(
  "La solicitud deduce el servicio internacional y sugiere la ruta Manta → Cali",
  exp.json?.solicitud?.servicio === "INTERNACIONAL" && exp.json?.rutaSugerida?.id === 1,
  exp.json?.rutaSugerida,
);

const cot = await llamar(COMERCIAL, "PUT", `/expedientes/${id}/cotizacion`, cotizacion);
comprobar("La cotización precarga USD 1.830 y suma USD 2.047,09", cot.json?.cotizacion?.total === "2047.09", cot.json);

const envio = await llamar(COMERCIAL, "POST", `/expedientes/${id}/cotizacion/envio`);
comprobar("Al enviarla el expediente pasa a Cotizado", envio.json?.estado === "COTIZADO", envio.json);

const sinPermiso = await llamar(COMERCIAL, "POST", `/expedientes/${id}/aprobacion`);
comprobar("Comercial no puede aprobar (R17)", sinPermiso.status === 403, sinPermiso.json);

const ver = await llamar(OPERACIONES, "GET", `/expedientes/${id}/verificacion`);
const unidad = ver.json?.unidades?.find((u: { resultado: string }) => u.resultado === "CUMPLE");
const chofer = ver.json?.choferes?.find((c: { resultado: string }) => c.resultado === "CUMPLE");
comprobar("Operaciones encuentra una unidad Cumple y un chofer Apto", !!unidad && !!chofer, ver.json?.unidades);

if (unidad && chofer) {
  const asig = await llamar(OPERACIONES, "PUT", `/expedientes/${id}/asignacion`, {
    unidadId: unidad.unidadId,
    choferId: chofer.choferId,
  });
  comprobar("Guarda la verificación", asig.status === 200, asig.json);
  const aprob = await llamar(OPERACIONES, "POST", `/expedientes/${id}/aprobacion`);
  comprobar("Aprueba la solicitud", aprob.json?.estado === "APROBADO", aprob.json);
}

// Separación de funciones: Lucía crea como Comercial y no puede aprobar como Operaciones.
const propio = await llamar(ASISTENTE_COMERCIAL, "POST", "/expedientes", {
  ...solicitud,
  fechaCargue: enDias(40),
});
await llamar(ASISTENTE_COMERCIAL, "PUT", `/expedientes/${propio.json?.id}/cotizacion`, cotizacion);
await llamar(ASISTENTE_COMERCIAL, "POST", `/expedientes/${propio.json?.id}/cotizacion/envio`);
const vista = await llamar(ASISTENTE_OPERACIONES, "GET", `/expedientes/${propio.json?.id}`);
comprobar(
  "La vista marca el bloqueo por separación de funciones",
  vista.json?.acciones?.bloqueadoPorSeparacion === true,
);
const autoaprobacion = await llamar(ASISTENTE_OPERACIONES, "POST", `/expedientes/${propio.json?.id}/aprobacion`);
comprobar("Quien creó la solicitud no la aprueba (R12)", autoaprobacion.status === 403, autoaprobacion.json);

const ajeno = await llamar(COMERCIAL, "GET", `/expedientes/${propio.json?.id}`);
comprobar("Un comercial no abre el expediente de otro (R01)", ajeno.status === 403);

// R30: un prospecto no pasa a Registrado sin sus 9 documentos.
const identificacion = `17${Date.now().toString().slice(-8)}001`;
const prospecto = await llamar(COMERCIAL, "POST", "/clientes", {
  razonSocial: "Cliente E2E S.A.",
  identificacion,
  direccion: null,
  contacto: "Contacto E2E",
  telefono: "0990000000",
  correo: "e2e@cliente.test",
});
comprobar("Comercial registra un cliente como prospecto (R30)", prospecto.json?.estado === "PROSPECTO", prospecto.json);
comprobar("La ficha trae los 9 documentos del formato 4", prospecto.json?.documentos?.length === 9);
const registro = await llamar(COMERCIAL, "POST", `/clientes/${prospecto.json?.id}/registro`);
comprobar(
  "Sin documentos no pasa a Registrado",
  registro.json?.error?.codigo === "DOCUMENTOS_INCOMPLETOS",
  registro.json,
);
const altaOperaciones = await llamar(OPERACIONES, "POST", "/clientes", {});
comprobar("Operaciones no registra clientes", altaOperaciones.status === 403);

const auditoria = await llamar(GERENCIA, "GET", "/auditoria?accion=solicitud.aprobar");
comprobar("La aprobación queda en la auditoría", Array.isArray(auditoria.json) && auditoria.json.length > 0);

console.log(fallos ? `\n${fallos} comprobación(es) fallaron` : "\nFlujo completo correcto");
process.exit(fallos ? 1 : 0);

export {};
