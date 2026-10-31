import { valibotResolver } from "@hookform/resolvers/valibot";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useForm } from "react-hook-form";
import * as v from "valibot";
import { api, mensajeDeError } from "@/api/cliente";
import type { ClaseCarga, TipoVehiculo } from "@/api/tipos";
import { Aviso, Campo, Cargando, Mono } from "@/components/comunes";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Table, Td, Th } from "@/components/ui/table";
import { aDecimal, cantidad, toneladas } from "@/lib/formato";
import {
  BotonDocumentos,
  BotonEstado,
  DialogoFormulario,
  EstadoActivo,
  Flota,
  medidaOpcional,
  nulo,
  obligatorio,
  opcional,
  ResumenDocs,
  Seccion,
  SinDato,
  useAccion,
  Vacio,
} from "./comun";
import { TablaTiposDocumento } from "./documentos";
import type { Transportista, Unidad } from "./tipos";

export function useClasesCarga() {
  return useQuery({ queryKey: ["clases-carga"], queryFn: () => api.get<ClaseCarga[]>("/clases-carga") });
}

export function useTiposVehiculo() {
  return useQuery({ queryKey: ["tipos-vehiculo"], queryFn: () => api.get<TipoVehiculo[]>("/tipos-vehiculo") });
}

export function useTransportistas() {
  return useQuery({ queryKey: ["transportistas"], queryFn: () => api.get<Transportista[]>("/transportistas") });
}

/** Tipos de equipo (R25), unidades con su capacidad real y documentos obligatorios del vehículo (R15). */
export function PestanaVehiculos({ editable }: { editable: boolean }) {
  return (
    <div className="flex flex-col gap-6">
      <TablaTipos editable={editable} />
      <TablaUnidades editable={editable} />
      <TablaTiposDocumento aplicaA="UNIDAD" editable={editable} />
    </div>
  );
}

// ---------- Tipos de vehículo ----------

function TablaTipos({ editable }: { editable: boolean }) {
  const tipos = useTiposVehiculo();
  const clases = useClasesCarga();
  const [edicion, setEdicion] = useState<TipoVehiculo | "nuevo" | null>(null);
  const nombreClase = (c: string) => clases.data?.find((x) => x.codigo === c)?.nombre ?? c;

  return (
    <Seccion
      titulo="Tipos de unidad y sus características"
      descripcion="Con estas características se decide si una unidad sirve para el tonelaje y el tipo de carga de una solicitud"
      acciones={
        editable && (
          <Button size="sm" variant="outline" onClick={() => setEdicion("nuevo")}>
            Agregar tipo
          </Button>
        )
      }
    >
      {tipos.isLoading && <Cargando />}
      {tipos.error && (
        <div className="p-4">
          <Aviso tono="no">{mensajeDeError(tipos.error)}</Aviso>
        </div>
      )}
      {tipos.data && !tipos.data.length && <Vacio>No hay tipos de vehículo.</Vacio>}
      {tipos.data && tipos.data.length > 0 && (
        <Table>
          <thead>
            <tr>
              <Th>Tipo de unidad</Th>
              <Th>Carrocería</Th>
              <Th>Capacidad máx.</Th>
              <Th>Volumen máx.</Th>
              <Th>Cargas permitidas</Th>
              <Th>Internacional</Th>
              <Th>Estado</Th>
              {editable && <Th className="sr-only">Acciones</Th>}
            </tr>
          </thead>
          <tbody>
            {tipos.data.map((t) => (
              <tr key={t.id}>
                <Td className="font-medium">{t.nombre}</Td>
                <Td>{t.carroceria}</Td>
                <Td>{t.capacidadKg ? toneladas(t.capacidadKg) : <SinDato />}</Td>
                <Td>{t.volumenM3 ? cantidad(t.volumenM3, "m³") : <SinDato />}</Td>
                <Td>{t.clasesPermitidas.map(nombreClase).join(", ") || "—"}</Td>
                <Td>{t.habilitableInternacional ? "Sí" : "No"}</Td>
                <Td>
                  <EstadoActivo activo={t.activo} />
                </Td>
                {editable && (
                  <Td className="text-right whitespace-nowrap">
                    <Button size="sm" variant="ghost" onClick={() => setEdicion(t)}>
                      Editar
                    </Button>
                    <BotonEstado ruta={`/tipos-vehiculo/${t.id}/estado`} activo={t.activo} nombre={t.nombre} />
                  </Td>
                )}
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      {edicion && (
        <FormularioTipo
          tipo={edicion === "nuevo" ? null : edicion}
          clases={clases.data ?? []}
          alCerrar={() => setEdicion(null)}
        />
      )}
    </Seccion>
  );
}

const EsquemaTipo = v.object({
  nombre: obligatorio(120),
  carroceria: obligatorio(80),
  capacidadKg: medidaOpcional,
  volumenM3: medidaOpcional,
  clasesPermitidas: v.pipe(v.array(v.string()), v.minLength(1, "Elija al menos una clase de carga")),
  habilitableInternacional: v.boolean(),
});
type DatosTipo = v.InferOutput<typeof EsquemaTipo>;

function FormularioTipo({
  tipo,
  clases,
  alCerrar,
}: {
  tipo: TipoVehiculo | null;
  clases: ClaseCarga[];
  alCerrar: () => void;
}) {
  const form = useForm<DatosTipo>({
    resolver: valibotResolver(EsquemaTipo),
    defaultValues: {
      nombre: tipo?.nombre ?? "",
      carroceria: tipo?.carroceria ?? "",
      capacidadKg: tipo?.capacidadKg ?? "",
      volumenM3: tipo?.volumenM3 ?? "",
      clasesPermitidas: tipo?.clasesPermitidas ?? ["GENERAL"],
      habilitableInternacional: tipo?.habilitableInternacional ?? false,
    },
  });
  const accion = useAccion((d: DatosTipo) => {
    const cuerpo = { ...d, capacidadKg: aDecimal(d.capacidadKg), volumenM3: aDecimal(d.volumenM3) };
    return tipo ? api.put(`/tipos-vehiculo/${tipo.id}`, cuerpo) : api.post("/tipos-vehiculo", cuerpo);
  }, alCerrar);
  const e = form.formState.errors;

  return (
    <DialogoFormulario
      abierto
      onOpenChange={(a) => !a && alCerrar()}
      titulo={tipo ? `Editar ${tipo.nombre}` : "Nuevo tipo de unidad"}
      descripcion="Cada unidad hereda el volumen de su tipo si no tiene uno propio; la capacidad real se registra en la unidad."
      enviando={accion.enviando}
      error={accion.error}
      onSubmit={form.handleSubmit((d) => accion.ejecutar(d))}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo etiqueta="Nombre" error={e.nombre?.message}>
          <Input {...form.register("nombre")} aria-invalid={!!e.nombre} />
        </Campo>
        <Campo etiqueta="Carrocería" error={e.carroceria?.message}>
          <Input {...form.register("carroceria")} aria-invalid={!!e.carroceria} />
        </Campo>
        <Campo etiqueta="Capacidad máxima (kg)" error={e.capacidadKg?.message}>
          <Input inputMode="decimal" {...form.register("capacidadKg")} aria-invalid={!!e.capacidadKg} />
        </Campo>
        <Campo etiqueta="Volumen máximo (m³)" error={e.volumenM3?.message}>
          <Input inputMode="decimal" {...form.register("volumenM3")} aria-invalid={!!e.volumenM3} />
        </Campo>
      </div>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-[13px] font-medium text-muted-foreground">Clases de carga permitidas</legend>
        <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
          {clases.map((c) => (
            <label key={c.codigo} className="flex items-center gap-2">
              <input type="checkbox" value={c.codigo} {...form.register("clasesPermitidas")} /> {c.nombre}
            </label>
          ))}
        </div>
        {e.clasesPermitidas && <span className="text-xs text-destructive">{e.clasesPermitidas.message}</span>}
      </fieldset>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" {...form.register("habilitableInternacional")} /> Habilitable para rutas internacionales
      </label>
    </DialogoFormulario>
  );
}

// ---------- Unidades ----------

function TablaUnidades({ editable }: { editable: boolean }) {
  const unidades = useQuery({ queryKey: ["unidades"], queryFn: () => api.get<Unidad[]>("/unidades") });
  const [edicion, setEdicion] = useState<Unidad | "nueva" | null>(null);

  return (
    <Seccion
      titulo="Unidades registradas"
      descripcion="Una unidad sin capacidad cargada queda Por confirmar en la verificación"
      acciones={
        editable && (
          <Button size="sm" variant="outline" onClick={() => setEdicion("nueva")}>
            Agregar unidad
          </Button>
        )
      }
    >
      {unidades.isLoading && <Cargando />}
      {unidades.error && (
        <div className="p-4">
          <Aviso tono="no">{mensajeDeError(unidades.error)}</Aviso>
        </div>
      )}
      {unidades.data && !unidades.data.length && <Vacio>No hay unidades registradas.</Vacio>}
      {unidades.data && unidades.data.length > 0 && (
        <Table>
          <thead>
            <tr>
              <Th>Unidad</Th>
              <Th>Marca y año</Th>
              <Th>Tipo</Th>
              <Th>Flota</Th>
              <Th>Capacidad</Th>
              <Th>Habilitación CAN</Th>
              <Th>GPS</Th>
              <Th>Documentos</Th>
              <Th>Estado</Th>
              <Th className="sr-only">Acciones</Th>
            </tr>
          </thead>
          <tbody>
            {unidades.data.map((u) => (
              <tr key={u.id} className={u.activo ? undefined : "text-muted-foreground"}>
                <Td>
                  <Mono>
                    {u.placaTracto}
                    {u.placaRemolque && ` + ${u.placaRemolque}`}
                  </Mono>
                </Td>
                <Td>{[u.marca, u.anio].filter(Boolean).join(" ") || <SinDato />}</Td>
                <Td>{u.tipoVehiculo?.nombre ?? <SinDato />}</Td>
                <Td>
                  <Flota flota={u.transportista} />
                </Td>
                <Td>{u.capacidadKg ? toneladas(u.capacidadKg) : <SinDato />}</Td>
                <Td>{u.habilitacionCan ? <Mono>{u.habilitacionCan}</Mono> : "No registrada"}</Td>
                <Td>{u.gps === "ACTIVO" ? "Activo" : u.gps === "INACTIVO" ? "Inactivo" : <SinDato />}</Td>
                <Td>
                  <ResumenDocs resumen={u.documentos} />
                </Td>
                <Td>
                  <EstadoActivo activo={u.activo} motivo={u.motivoEstado} />
                </Td>
                <Td className="text-right whitespace-nowrap">
                  <BotonDocumentos
                    titular={{ clase: "unidades", id: u.id, nombre: u.placaTracto }}
                    editable={editable}
                  />
                  {editable && (
                    <>
                      <Button size="sm" variant="ghost" onClick={() => setEdicion(u)}>
                        Editar
                      </Button>
                      <BotonEstado
                        ruta={`/unidades/${u.id}/estado`}
                        activo={u.activo}
                        nombre={`la unidad ${u.placaTracto}`}
                      />
                    </>
                  )}
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      {edicion && <FormularioUnidad unidad={edicion === "nueva" ? null : edicion} alCerrar={() => setEdicion(null)} />}
    </Seccion>
  );
}

const EsquemaUnidad = v.object({
  placaTracto: obligatorio(12),
  placaRemolque: opcional(12),
  marca: opcional(80),
  anio: opcional(30),
  tipoVehiculoId: v.string(),
  transportistaId: v.pipe(v.string(), v.minLength(1, "Elija el transportista")),
  capacidadKg: medidaOpcional,
  volumenM3: medidaOpcional,
  habilitacionCan: opcional(40),
  gps: v.picklist(["", "ACTIVO", "INACTIVO"]),
});
type DatosUnidad = v.InferOutput<typeof EsquemaUnidad>;

function FormularioUnidad({ unidad, alCerrar }: { unidad: Unidad | null; alCerrar: () => void }) {
  const tipos = useTiposVehiculo();
  const transportistas = useTransportistas();
  const form = useForm<DatosUnidad>({
    resolver: valibotResolver(EsquemaUnidad),
    defaultValues: {
      placaTracto: unidad?.placaTracto ?? "",
      placaRemolque: unidad?.placaRemolque ?? "",
      marca: unidad?.marca ?? "",
      anio: unidad?.anio ?? "",
      tipoVehiculoId: unidad?.tipoVehiculoId?.toString() ?? "",
      transportistaId: unidad?.transportistaId.toString() ?? "",
      capacidadKg: unidad?.capacidadKg ?? "",
      volumenM3: unidad?.volumenM3 ?? "",
      habilitacionCan: unidad?.habilitacionCan ?? "",
      gps: unidad?.gps ?? "",
    },
  });
  const accion = useAccion((d: DatosUnidad) => {
    const cuerpo = {
      placaTracto: d.placaTracto,
      placaRemolque: nulo(d.placaRemolque),
      marca: nulo(d.marca),
      anio: nulo(d.anio),
      tipoVehiculoId: d.tipoVehiculoId ? Number(d.tipoVehiculoId) : null,
      transportistaId: Number(d.transportistaId),
      capacidadKg: aDecimal(d.capacidadKg),
      volumenM3: aDecimal(d.volumenM3),
      habilitacionCan: nulo(d.habilitacionCan),
      gps: d.gps || null,
    };
    return unidad ? api.put(`/unidades/${unidad.id}`, cuerpo) : api.post("/unidades", cuerpo);
  }, alCerrar);
  const e = form.formState.errors;

  return (
    <DialogoFormulario
      abierto
      onOpenChange={(a) => !a && alCerrar()}
      titulo={unidad ? `Editar ${unidad.placaTracto}` : "Nueva unidad"}
      descripcion="Un dato vacío nunca cuenta como cumplido: la unidad queda Por confirmar hasta completarlo."
      enviando={accion.enviando}
      error={accion.error}
      onSubmit={form.handleSubmit((d) => accion.ejecutar(d))}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo etiqueta="Placa del tracto" error={e.placaTracto?.message}>
          <Input className="font-mono uppercase" {...form.register("placaTracto")} aria-invalid={!!e.placaTracto} />
        </Campo>
        <Campo etiqueta="Placa del remolque" error={e.placaRemolque?.message}>
          <Input className="font-mono uppercase" {...form.register("placaRemolque")} />
        </Campo>
        <Campo etiqueta="Marca" error={e.marca?.message}>
          <Input {...form.register("marca")} />
        </Campo>
        <Campo etiqueta="Año" error={e.anio?.message}>
          <Input {...form.register("anio")} />
        </Campo>
        <Campo etiqueta="Tipo de unidad">
          <Select {...form.register("tipoVehiculoId")}>
            <option value="">Sin tipo</option>
            {tipos.data
              ?.filter((t) => t.activo || t.id === unidad?.tipoVehiculoId)
              .map((t) => (
                <option key={t.id} value={t.id}>
                  {t.nombre}
                </option>
              ))}
          </Select>
        </Campo>
        <Campo etiqueta="Flota" error={e.transportistaId?.message}>
          <Select {...form.register("transportistaId")} aria-invalid={!!e.transportistaId}>
            <option value="">Elija…</option>
            {transportistas.data
              ?.filter((t) => t.activo || t.id === unidad?.transportistaId)
              .map((t) => (
                <option key={t.id} value={t.id}>
                  {t.tipo === "PROPIO" ? `Propia · ${t.razonSocial}` : `Tercero · ${t.razonSocial}`}
                </option>
              ))}
          </Select>
        </Campo>
        <Campo etiqueta="Capacidad real (kg)" error={e.capacidadKg?.message}>
          <Input inputMode="decimal" {...form.register("capacidadKg")} aria-invalid={!!e.capacidadKg} />
        </Campo>
        <Campo etiqueta="Volumen (m³)" ayuda="Vacío = el del tipo" error={e.volumenM3?.message}>
          <Input inputMode="decimal" {...form.register("volumenM3")} aria-invalid={!!e.volumenM3} />
        </Campo>
        <Campo etiqueta="Habilitación CAN (CHEC / CRU)" error={e.habilitacionCan?.message}>
          <Input className="font-mono" {...form.register("habilitacionCan")} />
        </Campo>
        <Campo etiqueta="GPS">
          <Select {...form.register("gps")}>
            <option value="">Sin dato</option>
            <option value="ACTIVO">Activo</option>
            <option value="INACTIVO">Inactivo</option>
          </Select>
        </Campo>
      </div>
    </DialogoFormulario>
  );
}
