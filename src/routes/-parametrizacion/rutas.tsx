import { valibotResolver } from "@hookform/resolvers/valibot";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useForm } from "react-hook-form";
import * as v from "valibot";
import { api, mensajeDeError } from "@/api/cliente";
import type { Ruta } from "@/api/tipos";
import { Aviso, Campo, Cargando, Dato } from "@/components/comunes";
import { nombreLocalidad, SelectorLocalidad, useLocalidades } from "@/components/SelectorLocalidad";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Table, Td, Th } from "@/components/ui/table";
import { cantidad, SERVICIOS } from "@/lib/formato";
import {
  BotonEstado,
  DialogoFormulario,
  EstadoActivo,
  entero,
  enteroOpcional,
  nulo,
  opcional,
  Seccion,
  useAccion,
  Vacio,
} from "./comun";

const OPERACION = { PROPIA: "Propia", SUBCONTRATADA: "Subcontratada", MIXTA: "Mixta" } as const;

/** Rutas autorizadas (R13): solo las activas aparecen en cotizaciones nuevas. */
export function PestanaRutas({ editable }: { editable: boolean }) {
  const rutas = useQuery({ queryKey: ["rutas"], queryFn: () => api.get<Ruta[]>("/rutas") });
  const [edicion, setEdicion] = useState<Ruta | "nueva" | null>(null);

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_300px]">
      <Seccion
        titulo="Rutas autorizadas"
        descripcion="Solo las rutas activas aparecen precargadas en la cotización"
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
                {editable && <Th className="sr-only">Acciones</Th>}
              </tr>
            </thead>
            <tbody>
              {rutas.data.map((r) => (
                <tr key={r.id} className={r.activo ? undefined : "text-muted-foreground"}>
                  <Td className="font-medium">
                    {r.nombre}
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
                      <Button size="sm" variant="ghost" aria-label={`Editar ${r.nombre}`} onClick={() => setEdicion(r)}>
                        Editar
                      </Button>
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

// Origen y destino salen del catálogo de localidades; el servicio, de sus países.
const Esquema = v.pipe(
  v.object({
    origenId: v.nullable(v.number()),
    origen: v.string(),
    destinoId: v.nullable(v.number()),
    destino: v.string(),
    tramos: opcional(400),
    servicio: v.nullable(v.picklist(["NACIONAL", "INTERNACIONAL"])),
    frontera: opcional(80),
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
  v.forward(
    v.check(
      (d) => d.servicio !== "INTERNACIONAL" || d.frontera.trim().length > 0,
      "Una ruta internacional necesita el paso de frontera",
    ),
    ["frontera"],
  ),
);
type Datos = v.InferOutput<typeof Esquema>;

function FormularioRuta({ ruta, alCerrar }: { ruta: Ruta | null; alCerrar: () => void }) {
  const form = useForm<Datos>({
    resolver: valibotResolver(Esquema),
    defaultValues: {
      origenId: ruta?.origenId ?? null,
      origen: ruta?.origen ?? "",
      destinoId: ruta?.destinoId ?? null,
      destino: ruta?.destino ?? "",
      tramos: ruta ? ruta.tramos.slice(1, -1).join(", ") : "",
      servicio: ruta?.servicio ?? null,
      frontera: ruta?.frontera ?? "",
      operacion: ruta?.operacion ?? "PROPIA",
      distanciaKm: ruta?.distanciaKm?.toString() ?? "",
      transitoDias: ruta?.transitoDias?.toString() ?? "",
      paradas: ruta?.paradas?.toString() ?? "",
    },
  });
  const accion = useAccion((d: Datos) => {
    const cuerpo = {
      origenId: d.origenId,
      destinoId: d.destinoId,
      tramos: d.tramos
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
      frontera: d.servicio === "INTERNACIONAL" ? nulo(d.frontera) : null,
      operacion: d.operacion,
      distanciaKm: entero(d.distanciaKm),
      transitoDias: entero(d.transitoDias),
      paradas: entero(d.paradas),
    };
    return ruta ? api.put(`/rutas/${ruta.id}`, cuerpo) : api.post("/rutas", cuerpo);
  }, alCerrar);
  const e = form.formState.errors;
  const localidades = useLocalidades();
  const lista = localidades.data ?? [];
  const [origenId, origen, destinoId, destino] = form.watch(["origenId", "origen", "destinoId", "destino"]);
  const o = lista.find((l) => l.id === origenId);
  const d = lista.find((l) => l.id === destinoId);
  // Al editar, una localidad ya desactivada sigue sin estar en la lista: se conserva el servicio guardado.
  const servicio = o && d ? (o.pais === d.pais ? "NACIONAL" : "INTERNACIONAL") : form.watch("servicio");
  const fijar = (lado: "origen" | "destino", id: number | null, texto: string) => {
    form.setValue(`${lado}Id`, id);
    form.setValue(lado, texto, { shouldValidate: form.formState.isSubmitted });
  };

  return (
    <DialogoFormulario
      abierto
      onOpenChange={(a) => !a && alCerrar()}
      titulo={ruta ? `Editar ${ruta.nombre}` : "Nueva ruta autorizada"}
      descripcion="Los cambios aplican a cotizaciones nuevas; las existentes conservan la ruta con que se cotizaron."
      enviando={accion.enviando}
      error={accion.error}
      onSubmit={form.handleSubmit((datos) => accion.ejecutar({ ...datos, servicio }))}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectorLocalidad
          etiqueta="Origen"
          valor={{ id: origenId, texto: o ? nombreLocalidad(o) : origen }}
          onCambio={(x) => fijar("origen", x.id, x.texto)}
          localidades={lista}
          error={e.origen?.message}
        />
        <SelectorLocalidad
          etiqueta="Destino"
          valor={{ id: destinoId, texto: d ? nombreLocalidad(d) : destino }}
          onCambio={(x) => fijar("destino", x.id, x.texto)}
          localidades={lista}
          error={e.destino?.message}
        />
      </div>
      <Campo
        etiqueta="Tramos intermedios"
        ayuda="Separados por coma, en orden. Ej.: Tulcán, Rumichaca, Ipiales"
        error={e.tramos?.message}
      >
        <Input {...form.register("tramos")} />
      </Campo>
      <div className="grid gap-4 sm:grid-cols-3">
        <dl className="flex flex-col justify-center">
          <Dato etiqueta="Servicio (según los países)">{servicio ? SERVICIOS[servicio] : "—"}</Dato>
        </dl>
        <Campo etiqueta="Frontera" error={e.frontera?.message}>
          <Input {...form.register("frontera")} disabled={servicio !== "INTERNACIONAL"} aria-invalid={!!e.frontera} />
        </Campo>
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
        <Campo etiqueta="Paradas autorizadas" error={e.paradas?.message}>
          <Input inputMode="numeric" {...form.register("paradas")} aria-invalid={!!e.paradas} />
        </Campo>
      </div>
    </DialogoFormulario>
  );
}
