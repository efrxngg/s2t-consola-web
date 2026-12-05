import { valibotResolver } from "@hookform/resolvers/valibot";
import { useQuery } from "@tanstack/react-query";
import { ImagesIcon, PencilIcon } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import * as v from "valibot";
import { api, mensajeDeError } from "@/api/cliente";
import { type ClaseCarga, clasesParaElegir, type TipoVehiculo } from "@/api/tipos";
import { BotonIcono } from "@/components/BotonIcono";
import { Aviso, Campo, Cargando, Mono } from "@/components/comunes";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input, Select } from "@/components/ui/input";
import { Table, Td, Th } from "@/components/ui/table";
import { rango } from "@/lib/esquemas";
import { aDecimal, cantidad, fechaHora, toneladas } from "@/lib/formato";
import { esAnioVehiculo, esNumeroContenedor, esPlaca, esVin, tieneLetras } from "@/lib/validaciones";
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
  Subpestanas,
  useAccion,
  useValorAlCargarOpciones,
  Vacio,
} from "./comun";
import { TablaTiposDocumento } from "./documentos";
import type { FotoUnidad, Transportista, Unidad } from "./tipos";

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
    <Subpestanas
      etiqueta="Vehículos"
      pestanas={[
        { id: "unidades", etiqueta: "Unidades", contenido: <TablaUnidades editable={editable} /> },
        { id: "tipos", etiqueta: "Tipos de vehículo", contenido: <TablaTipos editable={editable} /> },
        {
          id: "documentos",
          etiqueta: "Documentos requeridos",
          contenido: <TablaTiposDocumento aplicaA="UNIDAD" editable={editable} />,
        },
      ]}
    />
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
              {editable && <Th className="text-right">Acciones</Th>}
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
                    <BotonIcono icono={PencilIcon} etiqueta={`Editar ${t.nombre}`} onClick={() => setEdicion(t)} />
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
  nombre: v.pipe(obligatorio(120), v.check(tieneLetras, "El nombre debe contener letras")),
  carroceria: v.pipe(obligatorio(80), v.check(tieneLetras, "La carrocería debe contener letras")),
  capacidadKg: v.pipe(medidaOpcional, rango({ mayorQue: 0, max: 100000 }, "La capacidad")),
  volumenM3: v.pipe(medidaOpcional, rango({ mayorQue: 0, max: 200 }, "El volumen")),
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
    criteriaMode: "all",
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
          {clasesParaElegir(clases, tipo?.clasesPermitidas).map((c) => (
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
              <Th>Tracto</Th>
              <Th>Remolque</Th>
              <Th>Tipo</Th>
              <Th>Flota</Th>
              <Th>Capacidad</Th>
              <Th>Habilitación CAN</Th>
              <Th>GPS</Th>
              <Th>Documentos</Th>
              <Th>Estado</Th>
              <Th className="text-right">Acciones</Th>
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
                <Td>{[u.marca, u.modelo, u.anio].filter(Boolean).join(" ") || <SinDato />}</Td>
                <Td>
                  {[u.remolqueMarca, u.remolqueTipo, u.remolqueAnio].filter(Boolean).join(" ") ||
                    (u.placaRemolque ? <SinDato /> : "—")}
                  {u.contenedorNumero && (
                    <div className="text-xs text-muted-foreground">
                      Contenedor <Mono>{u.contenedorNumero}</Mono>
                    </div>
                  )}
                </Td>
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
                  <BotonFotos unidad={u} editable={editable} />
                  {editable && (
                    <>
                      <BotonIcono
                        icono={PencilIcon}
                        etiqueta={`Editar ${u.placaTracto}`}
                        onClick={() => setEdicion(u)}
                      />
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

const anioOpcional = v.pipe(
  v.string(),
  v.trim(),
  v.regex(/^(\d{4})?$/, "Año de 4 dígitos"),
  v.check((s) => s === "" || esAnioVehiculo(s), `Año entre 1950 y ${new Date().getFullYear() + 1}`),
);

const MENSAJE_PLACA =
  "Placa inválida: tres letras y 3 o 4 dígitos (ABC-1234); si es de otro país, 4 a 10 caracteres con algún dígito";

const EsquemaUnidadBase = v.object({
  // Tracto camión
  placaTracto: v.pipe(obligatorio(12), v.toUpperCase()),
  marca: opcional(80),
  modelo: opcional(80),
  anio: anioOpcional,
  color: opcional(40),
  vin: v.pipe(
    opcional(30),
    v.toUpperCase(),
    v.check((s) => s === "" || esVin(s), "VIN inválido: 17 caracteres (letras y números, sin I, O ni Q)"),
  ),
  paisMatricula: opcional(40),
  // Remolque o semirremolque
  placaRemolque: v.pipe(opcional(12), v.toUpperCase()),
  remolqueMarca: opcional(80),
  remolqueTipo: opcional(80),
  remolqueAnio: anioOpcional,
  remolquePais: opcional(40),
  remolqueHabilitacion: opcional(40),
  // Contenedor, si aplica
  contenedorNumero: v.pipe(
    opcional(20),
    v.toUpperCase(),
    v.check(
      (s) => s === "" || esNumeroContenedor(s),
      "Contenedor inválido: 4 letras (la cuarta U, J o Z) y 7 dígitos, p. ej. MSKU1234567",
    ),
  ),
  contenedorTipo: opcional(40),
  contenedorTaraKg: v.pipe(medidaOpcional, rango({ mayorQue: 0, max: 40000 }, "La tara")),
  contenedorCapacidad: opcional(40),
  contenedorSello: opcional(40),
  // Datos para la verificación
  tipoVehiculoId: v.string(),
  transportistaId: v.pipe(v.string(), v.minLength(1, "Elija el transportista")),
  capacidadKg: v.pipe(medidaOpcional, rango({ mayorQue: 0, max: 100000 }, "La capacidad")),
  volumenM3: v.pipe(medidaOpcional, rango({ mayorQue: 0, max: 200 }, "El volumen")),
  habilitacionCan: opcional(40),
  gps: v.picklist(["", "ACTIVO", "INACTIVO"]),
});
const EsquemaUnidad = v.pipe(
  EsquemaUnidadBase,
  v.forward(
    v.partialCheck([["placaTracto"], ["paisMatricula"]], (d) => esPlaca(d.placaTracto, d.paisMatricula), MENSAJE_PLACA),
    ["placaTracto"],
  ),
  v.forward(
    v.partialCheck(
      [["placaRemolque"], ["remolquePais"]],
      (d) => d.placaRemolque === "" || esPlaca(d.placaRemolque, d.remolquePais),
      MENSAJE_PLACA,
    ),
    ["placaRemolque"],
  ),
  v.forward(
    v.partialCheck(
      [["placaRemolque"], ["placaTracto"]],
      (d) => d.placaRemolque === "" || d.placaRemolque.replace(/-/g, "") !== d.placaTracto.replace(/-/g, ""),
      "El remolque no puede tener la misma placa que el tracto",
    ),
    ["placaRemolque"],
  ),
);
type DatosUnidad = v.InferOutput<typeof EsquemaUnidad>;

const TEXTOS_UNIDAD = [
  "placaTracto",
  "marca",
  "modelo",
  "anio",
  "color",
  "vin",
  "paisMatricula",
  "placaRemolque",
  "remolqueMarca",
  "remolqueTipo",
  "remolqueAnio",
  "remolquePais",
  "remolqueHabilitacion",
  "contenedorNumero",
  "contenedorTipo",
  "contenedorTaraKg",
  "contenedorCapacidad",
  "contenedorSello",
  "capacidadKg",
  "volumenM3",
  "habilitacionCan",
] as const;

/** Registro de la unidad según el formato 5: tracto, remolque y contenedor por separado (R29). */
function FormularioUnidad({ unidad, alCerrar }: { unidad: Unidad | null; alCerrar: () => void }) {
  const tipos = useTiposVehiculo();
  const transportistas = useTransportistas();
  const form = useForm<DatosUnidad>({
    resolver: valibotResolver(EsquemaUnidad),
    criteriaMode: "all",
    defaultValues: {
      ...Object.fromEntries(TEXTOS_UNIDAD.map((k) => [k, unidad?.[k] ?? ""])),
      tipoVehiculoId: unidad?.tipoVehiculoId?.toString() ?? "",
      transportistaId: unidad?.transportistaId.toString() ?? "",
      gps: unidad?.gps ?? "",
    } as DatosUnidad,
  });
  useValorAlCargarOpciones(
    () => form.setValue("transportistaId", unidad?.transportistaId.toString() ?? ""),
    !!transportistas.data,
  );
  useValorAlCargarOpciones(
    () => form.setValue("tipoVehiculoId", unidad?.tipoVehiculoId?.toString() ?? ""),
    !!tipos.data,
  );
  const accion = useAccion((d: DatosUnidad) => {
    const cuerpo = {
      placaTracto: d.placaTracto,
      marca: nulo(d.marca),
      modelo: nulo(d.modelo),
      anio: nulo(d.anio),
      color: nulo(d.color),
      vin: nulo(d.vin),
      paisMatricula: nulo(d.paisMatricula),
      placaRemolque: nulo(d.placaRemolque),
      remolqueMarca: nulo(d.remolqueMarca),
      remolqueTipo: nulo(d.remolqueTipo),
      remolqueAnio: nulo(d.remolqueAnio),
      remolquePais: nulo(d.remolquePais),
      remolqueHabilitacion: nulo(d.remolqueHabilitacion),
      contenedorNumero: nulo(d.contenedorNumero),
      contenedorTipo: nulo(d.contenedorTipo),
      contenedorTaraKg: aDecimal(d.contenedorTaraKg),
      contenedorCapacidad: nulo(d.contenedorCapacidad),
      contenedorSello: nulo(d.contenedorSello),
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
  const texto = (
    campo: (typeof TEXTOS_UNIDAD)[number],
    etiqueta: string,
    extra: { mono?: boolean; ayuda?: string; modo?: "numeric" | "decimal"; largo?: number } = {},
  ) => (
    <Campo etiqueta={etiqueta} error={e[campo]?.message} ayuda={extra.ayuda}>
      <Input
        className={extra.mono ? "font-mono uppercase" : undefined}
        inputMode={extra.modo}
        maxLength={extra.largo}
        {...form.register(campo)}
        aria-invalid={!!e[campo]}
      />
    </Campo>
  );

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
      <fieldset className="flex flex-col gap-3">
        <legend className="mb-2 text-sm font-semibold">Tracto camión</legend>
        <div className="grid gap-4 sm:grid-cols-3">
          {texto("placaTracto", "Placa", { mono: true })}
          {texto("marca", "Marca")}
          {texto("modelo", "Modelo")}
          {texto("anio", "Año", { modo: "numeric", largo: 4 })}
          {texto("color", "Color")}
          {texto("vin", "Número VIN", { mono: true })}
          {texto("paisMatricula", "País de matrícula")}
        </div>
      </fieldset>
      <fieldset className="flex flex-col gap-3">
        <legend className="mb-2 text-sm font-semibold">Remolque / semirremolque</legend>
        <div className="grid gap-4 sm:grid-cols-3">
          {texto("placaRemolque", "Placa", { mono: true })}
          {texto("remolqueMarca", "Marca")}
          {texto("remolqueTipo", "Tipo")}
          {texto("remolqueAnio", "Año", { modo: "numeric", largo: 4 })}
          {texto("remolquePais", "País de matrícula")}
          {texto("remolqueHabilitacion", "Número de habilitación", { mono: true })}
        </div>
      </fieldset>
      <fieldset className="flex flex-col gap-3">
        <legend className="mb-2 text-sm font-semibold">Contenedor (si aplica)</legend>
        <div className="grid gap-4 sm:grid-cols-3">
          {texto("contenedorNumero", "Número de contenedor", { mono: true })}
          {texto("contenedorTipo", "Tipo")}
          {texto("contenedorTaraKg", "Tara (kg)", { modo: "decimal" })}
          {texto("contenedorCapacidad", "Capacidad")}
          {texto("contenedorSello", "Sello de seguridad N.º", { mono: true })}
        </div>
      </fieldset>
      <fieldset className="flex flex-col gap-3">
        <legend className="mb-2 text-sm font-semibold">Datos para la verificación</legend>
        <div className="grid gap-4 sm:grid-cols-2">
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
          {texto("capacidadKg", "Capacidad real (kg)", { modo: "decimal" })}
          {texto("volumenM3", "Volumen (m³)", { ayuda: "Vacío = el del tipo", modo: "decimal" })}
          {texto("habilitacionCan", "Habilitación CAN (CHEC / CRU)", { mono: true })}
          <Campo etiqueta="GPS">
            <Select {...form.register("gps")}>
              <option value="">Sin dato</option>
              <option value="ACTIVO">Activo</option>
              <option value="INACTIVO">Inactivo</option>
            </Select>
          </Campo>
        </div>
      </fieldset>
    </DialogoFormulario>
  );
}

/** Fotos de la unidad (R31): se listan, se descargan y, si el rol edita, se suben en JPG o PNG. */
function BotonFotos({ unidad, editable }: { unidad: Unidad; editable: boolean }) {
  const [abierto, setAbierto] = useState(false);
  return (
    <>
      <BotonIcono icono={ImagesIcon} etiqueta={`Fotos de ${unidad.placaTracto}`} onClick={() => setAbierto(true)} />
      <Dialog open={abierto} onOpenChange={setAbierto}>
        <DialogContent>
          <DialogTitle>Fotos · {unidad.placaTracto}</DialogTitle>
          <DialogDescription>Registro fotográfico de la unidad, en JPG o PNG de hasta 10 MB.</DialogDescription>
          {abierto && <ListaFotos unidad={unidad} editable={editable} />}
        </DialogContent>
      </Dialog>
    </>
  );
}

function ListaFotos({ unidad, editable }: { unidad: Unidad; editable: boolean }) {
  const fotos = useQuery({
    queryKey: ["fotos", unidad.id],
    queryFn: () => api.get<FotoUnidad[]>(`/unidades/${unidad.id}/fotos`),
  });
  const subir = useAccion((archivo: File) => api.subir(`/unidades/${unidad.id}/fotos`, archivo));
  const [errorDescarga, setErrorDescarga] = useState<string | null>(null);

  return (
    <div className="mt-4 flex flex-col gap-3">
      {fotos.isLoading && <Cargando />}
      {fotos.error && <Aviso tono="no">{mensajeDeError(fotos.error)}</Aviso>}
      {fotos.data && !fotos.data.length && <Vacio>La unidad no tiene fotos.</Vacio>}
      {fotos.data && fotos.data.length > 0 && (
        <ul className="divide-y divide-linea rounded-md border">
          {fotos.data.map((f) => (
            <li key={f.id} className="flex flex-wrap items-center justify-between gap-3 px-3 py-2 text-sm">
              <div>
                <p className="font-medium">{f.nombre}</p>
                <p className="text-xs text-muted-foreground">
                  {fechaHora(f.subidoEn)} · {Math.max(1, Math.round(f.tamano / 1024))} KB
                </p>
              </div>
              <Button
                size="sm"
                variant="ghost"
                aria-label={`Descargar ${f.nombre}`}
                onClick={() =>
                  api
                    .descargar(`/unidades/${unidad.id}/fotos/${f.id}`, f.nombre)
                    .catch((e) => setErrorDescarga(mensajeDeError(e)))
                }
              >
                Descargar
              </Button>
            </li>
          ))}
        </ul>
      )}
      {editable && (
        <Button variant="outline" asChild>
          <label className="cursor-pointer">
            {subir.enviando ? "Subiendo…" : "Subir foto"}
            <input
              type="file"
              accept=".jpg,.jpeg,.png,image/jpeg,image/png"
              className="sr-only"
              disabled={subir.enviando}
              onChange={(e) => {
                const archivo = e.target.files?.[0];
                if (archivo) subir.ejecutar(archivo);
                e.target.value = "";
              }}
            />
          </label>
        </Button>
      )}
      {(subir.error || errorDescarga) && <Aviso tono="no">{subir.error ?? errorDescarga}</Aviso>}
    </div>
  );
}
