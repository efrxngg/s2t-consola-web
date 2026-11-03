import { valibotResolver } from "@hookform/resolvers/valibot";
import { useQuery } from "@tanstack/react-query";
import { ArrowDownIcon, ArrowUpIcon, PencilIcon, PlusIcon, StarIcon, XIcon } from "lucide-react";
import type * as React from "react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import * as v from "valibot";
import { api, mensajeDeError } from "@/api/cliente";
import type { Localidad, Ruta } from "@/api/tipos";
import { BotonIcono } from "@/components/BotonIcono";
import { Aviso, Campo, Cargando, Dato } from "@/components/comunes";
import {
  type DatosParaCrear,
  nombreLocalidad,
  SelectorLocalidad,
  useLocalidades,
} from "@/components/SelectorLocalidad";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Table, Td, Th } from "@/components/ui/table";
import { cantidad, SERVICIOS } from "@/lib/formato";
import { cn } from "@/lib/utils";
import {
  BotonEstado,
  DialogoFormulario,
  EstadoActivo,
  entero,
  enteroOpcional,
  Seccion,
  useAccion,
  Vacio,
} from "./comun";
import { FormularioLocalidad } from "./localidades";

const OPERACION = { PROPIA: "Propia", SUBCONTRATADA: "Subcontratada", MIXTA: "Mixta" } as const;

/** Rutas autorizadas (R13): solo las activas aparecen en cotizaciones nuevas. */
export function PestanaRutas({ editable }: { editable: boolean }) {
  const rutas = useQuery({ queryKey: ["rutas"], queryFn: () => api.get<Ruta[]>("/rutas") });
  const [edicion, setEdicion] = useState<Ruta | "nueva" | null>(null);
  const preferir = useAccion((id: number) => api.post(`/rutas/${id}/preferida`));
  // Rutas que unen el mismo origen y destino: entre ellas se elige la preferida.
  const hermanas = (r: Ruta) =>
    (rutas.data ?? []).filter((x) => x.origenId === r.origenId && x.destinoId === r.destinoId);

  return (
    <div className="flex flex-col gap-6">
      <Seccion
        titulo="Rutas autorizadas"
        descripcion="Solo las activas aparecen en la cotización. Si hay varias entre las mismas ciudades, se sugiere la preferida (★)"
        acciones={
          editable && (
            <Button size="sm" variant="outline" onClick={() => setEdicion("nueva")}>
              Agregar ruta
            </Button>
          )
        }
      >
        {rutas.isLoading && <Cargando />}
        {rutas.error && (
          <div className="p-4">
            <Aviso tono="no">{mensajeDeError(rutas.error)}</Aviso>
          </div>
        )}
        {rutas.data && !rutas.data.length && <Vacio>No hay rutas registradas.</Vacio>}
        {preferir.error && (
          <div className="p-4">
            <Aviso tono="no">{preferir.error}</Aviso>
          </div>
        )}
        {rutas.data && rutas.data.length > 0 && (
          <Table>
            <thead>
              <tr>
                <Th>Ruta</Th>
                <Th>Tramos</Th>
                <Th>Servicio</Th>
                <Th>Frontera</Th>
                <Th>Distancia</Th>
                <Th>Tránsito</Th>
                <Th>Paradas</Th>
                <Th>Estado</Th>
                {editable && <Th className="text-right">Acciones</Th>}
              </tr>
            </thead>
            <tbody>
              {rutas.data.map((r) => (
                <tr key={r.id} className={r.activo ? undefined : "text-muted-foreground"}>
                  <Td className="font-medium">
                    {r.nombre}
                    {r.preferida && hermanas(r).length > 1 && (
                      <Badge
                        variant="info"
                        className="ml-2 align-middle"
                        title="Es la que se sugiere en la solicitud y la cotización entre estas ciudades"
                      >
                        Preferida
                      </Badge>
                    )}
                    <div className="text-xs font-normal text-muted-foreground">
                      Operación {OPERACION[r.operacion].toLowerCase()}
                    </div>
                  </Td>
                  <Td>{r.tramos.join(" · ")}</Td>
                  <Td>{SERVICIOS[r.servicio]}</Td>
                  <Td>{r.frontera ?? "—"}</Td>
                  <Td>{r.distanciaKm == null ? <Pendiente /> : cantidad(r.distanciaKm, "km")}</Td>
                  <Td>{r.transitoDias == null ? <Pendiente /> : `${r.transitoDias} días`}</Td>
                  <Td>{r.paradas == null ? <Pendiente /> : r.paradas}</Td>
                  <Td>
                    <EstadoActivo activo={r.activo} motivo={r.motivoEstado} />
                  </Td>
                  {editable && (
                    <Td className="text-right whitespace-nowrap">
                      {r.activo && !r.preferida && hermanas(r).some((x) => x.activo && x.id !== r.id) && (
                        <BotonIcono
                          icono={StarIcon}
                          etiqueta={`Marcar ${r.nombre} como preferida`}
                          onClick={() => preferir.ejecutar(r.id)}
                        />
                      )}
                      <BotonIcono icono={PencilIcon} etiqueta={`Editar ${r.nombre}`} onClick={() => setEdicion(r)} />
                      <BotonEstado ruta={`/rutas/${r.id}/estado`} activo={r.activo} nombre={`la ruta ${r.nombre}`} />
                    </Td>
                  )}
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Seccion>
      <aside className="flex flex-col gap-3 rounded-md border bg-card p-4 text-sm">
        <h2 className="font-semibold">Dónde se usan</h2>
        <p className="text-muted-foreground">
          <strong className="text-foreground">Cotización:</strong> se propone la ruta que une el origen y el destino de
          la solicitud; la tarifa se llena según el tipo de vehículo.
        </p>
        <p className="text-muted-foreground">
          <strong className="text-foreground">Verificar transportista:</strong> en rutas internacionales exige
          habilitación CAN.
        </p>
        <p className="text-muted-foreground">
          Una ruta desactivada sigue visible en las cotizaciones que ya la usaban.
        </p>
      </aside>
      {edicion && <FormularioRuta ruta={edicion === "nueva" ? null : edicion} alCerrar={() => setEdicion(null)} />}
    </div>
  );
}

function Pendiente() {
  return <span className="text-muted-foreground">Por definir</span>;
}

// Origen, destino y paradas salen del catálogo de localidades; el servicio, de los países,
// y la frontera, de las paradas que son paso de frontera.
const Esquema = v.pipe(
  v.object({
    origenId: v.nullable(v.number()),
    origen: v.string(),
    destinoId: v.nullable(v.number()),
    destino: v.string(),
    servicio: v.nullable(v.picklist(["NACIONAL", "INTERNACIONAL"])),
    operacion: v.picklist(["PROPIA", "SUBCONTRATADA", "MIXTA"]),
    distanciaKm: enteroOpcional,
    transitoDias: enteroOpcional,
    paradas: enteroOpcional,
  }),
  v.forward(
    v.check((d) => d.origenId != null, "Elija el origen de la lista de localidades"),
    ["origen"],
  ),
  v.forward(
    v.check((d) => d.destinoId != null, "Elija el destino de la lista de localidades"),
    ["destino"],
  ),
  v.forward(
    v.check((d) => d.origenId == null || d.origenId !== d.destinoId, "El destino debe ser otra ciudad"),
    ["destino"],
  ),
);
type Datos = v.InferOutput<typeof Esquema>;

/** Parada intermedia en edición; clave estable para reordenar sin perder el foco. */
type Parada = { clave: number; id: number | null; texto: string };
let secuencia = 0;

/** Dónde va la localidad que se está agregando al catálogo desde el formulario. */
type Destino = "origen" | "destino" | number;

function paradasIniciales(ruta: Ruta | null, lista: Localidad[]): Parada[] {
  if (!ruta) return [];
  const nombres = ruta.tramos.slice(1, -1);
  return ruta.intermedioIds.map((id, i) => {
    const l = lista.find((x) => x.id === id);
    const texto = l ? nombreLocalidad(l) : ruta.intermedioIds.length === nombres.length ? (nombres[i] ?? "") : "";
    return { clave: ++secuencia, id, texto };
  });
}

function FormularioRuta({ ruta, alCerrar }: { ruta: Ruta | null; alCerrar: () => void }) {
  const localidades = useLocalidades();
  const lista = localidades.data ?? [];
  const form = useForm<Datos>({
    resolver: valibotResolver(Esquema),
    defaultValues: {
      origenId: ruta?.origenId ?? null,
      origen: ruta?.origen ?? "",
      destinoId: ruta?.destinoId ?? null,
      destino: ruta?.destino ?? "",
      servicio: ruta?.servicio ?? null,
      operacion: ruta?.operacion ?? "PROPIA",
      distanciaKm: ruta?.distanciaKm?.toString() ?? "",
      transitoDias: ruta?.transitoDias?.toString() ?? "",
      paradas: ruta?.paradas?.toString() ?? "",
    },
  });
  const [paradas, setParadas] = useState<Parada[]>(() => paradasIniciales(ruta, lista));
  const [errorParadas, setErrorParadas] = useState<string | null>(null);
  const [creando, setCreando] = useState<{ texto: string; datos?: DatosParaCrear; destino: Destino } | null>(null);

  const accion = useAccion((d: Datos) => {
    const cuerpo = {
      origenId: d.origenId,
      destinoId: d.destinoId,
      intermedioIds: paradas.map((p) => p.id),
      operacion: d.operacion,
      distanciaKm: entero(d.distanciaKm),
      transitoDias: entero(d.transitoDias),
      paradas: entero(d.paradas),
    };
    return ruta ? api.put(`/rutas/${ruta.id}`, cuerpo) : api.post("/rutas", cuerpo);
  }, alCerrar);
  const e = form.formState.errors;
  const [origenId, origen, destinoId, destino] = form.watch(["origenId", "origen", "destinoId", "destino"]);
  const o = lista.find((l) => l.id === origenId);
  const d = lista.find((l) => l.id === destinoId);
  // Al editar, una localidad ya desactivada no está en la lista: se conserva el servicio guardado.
  const servicio = o && d ? (o.pais === d.pais ? "NACIONAL" : "INTERNACIONAL") : form.watch("servicio");
  const fronteras = paradas
    .map((p) => lista.find((l) => l.id === p.id))
    .filter((l) => l?.tipo === "FRONTERA")
    .map((l) => l?.ciudad);
  const faltaFrontera = servicio === "INTERNACIONAL" && fronteras.length === 0;

  const fijar = (lado: "origen" | "destino", id: number | null, texto: string) => {
    form.setValue(`${lado}Id`, id);
    form.setValue(lado, texto, { shouldValidate: form.formState.isSubmitted });
  };
  const cambiarParada = (clave: number, cambio: Partial<Parada>) =>
    setParadas((ps) => ps.map((p) => (p.clave === clave ? { ...p, ...cambio } : p)));
  const mover = (i: number, paso: -1 | 1) =>
    setParadas((ps) => {
      const copia = [...ps];
      const [p] = copia.splice(i, 1);
      if (p) copia.splice(i + paso, 0, p);
      return copia;
    });
  const asignarCreada = (l: Localidad, destinoCreada: Destino) => {
    const valor = { id: l.id, texto: nombreLocalidad(l) };
    if (destinoCreada === "origen" || destinoCreada === "destino") fijar(destinoCreada, valor.id, valor.texto);
    else cambiarParada(destinoCreada, valor);
  };

  const guardar = form.handleSubmit((datos) => {
    const ids = paradas.map((p) => p.id);
    let problema: string | null = null;
    if (ids.some((id) => id == null)) problema = "Elija cada parada de la lista o quítela";
    else if (new Set([datos.origenId, datos.destinoId, ...ids]).size !== ids.length + 2) {
      problema = "Una parada no se repite ni coincide con el origen o el destino";
    } else if (faltaFrontera) problema = "Una ruta internacional necesita un paso de frontera entre sus paradas";
    setErrorParadas(problema);
    if (!problema) accion.ejecutar({ ...datos, servicio });
  });

  const usadas = [origenId, destinoId, ...paradas.map((p) => p.id)].filter((x): x is number => x != null);
  const recorrido = [o?.ciudad ?? origen, ...paradas.map((p) => p.texto.split(",")[0]), d?.ciudad ?? destino]
    .map((x) => x?.trim())
    .filter(Boolean);

  return (
    <>
      <DialogoFormulario
        abierto
        onOpenChange={(a) => !a && !creando && alCerrar()}
        titulo={ruta ? `Editar ${ruta.nombre}` : "Nueva ruta autorizada"}
        descripcion="Los cambios aplican a cotizaciones nuevas; las existentes conservan la ruta con que se cotizaron."
        enviando={accion.enviando}
        error={accion.error}
        onSubmit={guardar}
      >
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-[13px] font-medium text-muted-foreground">Recorrido</legend>
          <ol className="flex flex-col gap-2">
            <FilaParada numero={1} extremo>
              <SelectorLocalidad
                etiqueta="Origen"
                valor={{ id: origenId, texto: o ? nombreLocalidad(o) : origen }}
                onCambio={(x) => fijar("origen", x.id, x.texto)}
                localidades={lista}
                excluir={usadas}
                elegirEnMapa
                onCrear={(texto, datos) => setCreando({ texto, datos, destino: "origen" })}
                error={e.origen?.message}
              />
            </FilaParada>
            {paradas.map((p, i) => (
              <FilaParada key={p.clave} numero={i + 2}>
                <div className="flex items-start gap-1">
                  <SelectorLocalidad
                    className="flex-1"
                    etiqueta={`Parada ${i + 1}`}
                    etiquetaOculta
                    limpiable={false}
                    valor={{ id: p.id, texto: p.texto }}
                    onCambio={(x) => cambiarParada(p.clave, x)}
                    localidades={lista}
                    excluir={usadas}
                    elegirEnMapa
                    onCrear={(texto, datos) => setCreando({ texto, datos, destino: p.clave })}
                    placeholder="Ciudad o paso de frontera"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-10"
                    aria-label={`Subir la parada ${i + 1}`}
                    disabled={i === 0}
                    onClick={() => mover(i, -1)}
                  >
                    <ArrowUpIcon aria-hidden />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-10"
                    aria-label={`Bajar la parada ${i + 1}`}
                    disabled={i === paradas.length - 1}
                    onClick={() => mover(i, 1)}
                  >
                    <ArrowDownIcon aria-hidden />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-10"
                    aria-label={`Quitar la parada ${i + 1}`}
                    onClick={() => setParadas((ps) => ps.filter((x) => x.clave !== p.clave))}
                  >
                    <XIcon aria-hidden />
                  </Button>
                </div>
              </FilaParada>
            ))}
            <li className="pl-9">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setParadas((ps) => [...ps, { clave: ++secuencia, id: null, texto: "" }])}
              >
                <PlusIcon aria-hidden /> Agregar parada
              </Button>
            </li>
            <FilaParada numero={paradas.length + 2} extremo>
              <SelectorLocalidad
                etiqueta="Destino"
                valor={{ id: destinoId, texto: d ? nombreLocalidad(d) : destino }}
                onCambio={(x) => fijar("destino", x.id, x.texto)}
                localidades={lista}
                excluir={usadas}
                elegirEnMapa
                onCrear={(texto, datos) => setCreando({ texto, datos, destino: "destino" })}
                error={e.destino?.message}
              />
            </FilaParada>
          </ol>
          {recorrido.length > 1 && (
            <p className="rounded-md bg-muted px-3 py-2 text-sm">
              <span className="text-muted-foreground">Recorrido: </span>
              {recorrido.join(" → ")}
            </p>
          )}
          {errorParadas && (
            <p role="alert" className="text-xs text-destructive">
              {errorParadas}
            </p>
          )}
        </fieldset>
        <div className="grid gap-4 sm:grid-cols-3">
          <dl className="flex flex-col justify-center">
            <Dato etiqueta="Servicio (según los países)">{servicio ? SERVICIOS[servicio] : "—"}</Dato>
          </dl>
          <dl className="flex flex-col justify-center">
            <Dato etiqueta="Frontera (según las paradas)">
              {servicio !== "INTERNACIONAL" ? (
                "No aplica"
              ) : faltaFrontera ? (
                <span className="text-alerta-texto">Agregue el paso de frontera</span>
              ) : (
                fronteras.join(" · ")
              )}
            </Dato>
          </dl>
          <Campo etiqueta="Operación">
            <Select {...form.register("operacion")}>
              {Object.entries(OPERACION).map(([k, t]) => (
                <option key={k} value={k}>
                  {t}
                </option>
              ))}
            </Select>
          </Campo>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <Campo etiqueta="Distancia (km)" error={e.distanciaKm?.message}>
            <Input inputMode="numeric" {...form.register("distanciaKm")} aria-invalid={!!e.distanciaKm} />
          </Campo>
          <Campo etiqueta="Tránsito (días)" error={e.transitoDias?.message}>
            <Input inputMode="numeric" {...form.register("transitoDias")} aria-invalid={!!e.transitoDias} />
          </Campo>
          <Campo etiqueta="Paradas autorizadas" ayuda="Alimentación, descanso y combustible" error={e.paradas?.message}>
            <Input inputMode="numeric" {...form.register("paradas")} aria-invalid={!!e.paradas} />
          </Campo>
        </div>
      </DialogoFormulario>
      {creando && (
        <FormularioLocalidad
          localidad={null}
          inicial={{
            ciudad: creando.texto,
            provincia: creando.datos?.provincia,
            pais: creando.datos?.pais,
            latitud: creando.datos?.latitud?.toFixed(6),
            longitud: creando.datos?.longitud?.toFixed(6),
          }}
          alCerrar={() => setCreando(null)}
          alGuardar={(l) => asignarCreada(l, creando.destino)}
        />
      )}
    </>
  );
}

/** Fila numerada del recorrido; origen y destino van marcados como extremos. */
function FilaParada({ numero, extremo, children }: { numero: number; extremo?: boolean; children: React.ReactNode }) {
  return (
    <li className="flex items-start gap-3">
      <span
        aria-hidden
        className={cn(
          "mt-2.5 flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
          extremo ? "bg-primary text-primary-foreground" : "bg-muted",
          extremo && "mt-8",
        )}
      >
        {numero}
      </span>
      <div className="min-w-0 flex-1">{children}</div>
    </li>
  );
}
