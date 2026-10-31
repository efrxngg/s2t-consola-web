import { valibotResolver } from "@hookform/resolvers/valibot";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useForm } from "react-hook-form";
import * as v from "valibot";
import { api, mensajeDeError } from "@/api/cliente";
import { Aviso, Campo, Cargando, Mono } from "@/components/comunes";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Table, Td, Th } from "@/components/ui/table";
import { fecha } from "@/lib/formato";
import {
  BotonDocumentos,
  BotonEstado,
  DialogoFormulario,
  EstadoActivo,
  entero,
  enteroOpcional,
  Flota,
  nulo,
  obligatorio,
  opcional,
  ResumenDocs,
  Seccion,
  SinDato,
  useAccion,
  Vacio,
} from "./comun";
import { TablaTiposDocumento, useTiposDocumento } from "./documentos";
import type { Chofer, Regla } from "./tipos";
import { useClasesCarga, useTiposVehiculo, useTransportistas } from "./vehiculos";

function useLicencias() {
  return useQuery({ queryKey: ["licencias"], queryFn: () => api.get<string[]>("/licencias") });
}

/** Choferes (R10), reglas de calificación por tipo de equipo y clase de carga (R26) y sus documentos (R15). */
export function PestanaChoferes({ editable }: { editable: boolean }) {
  return (
    <div className="flex flex-col gap-6">
      <TablaChoferes editable={editable} />
      <TablaReglas editable={editable} />
      <TablaTiposDocumento aplicaA="CHOFER" editable={editable} />
    </div>
  );
}

// ---------- Choferes ----------

function TablaChoferes({ editable }: { editable: boolean }) {
  const choferes = useQuery({ queryKey: ["choferes"], queryFn: () => api.get<Chofer[]>("/choferes") });
  const [edicion, setEdicion] = useState<Chofer | "nuevo" | null>(null);

  return (
    <Seccion
      titulo="Choferes registrados"
      descripcion="Licencia, vigencia y capacitación BASC se revisan en la verificación de cada solicitud"
      acciones={
        editable && (
          <Button size="sm" variant="outline" onClick={() => setEdicion("nuevo")}>
            Agregar chofer
          </Button>
        )
      }
    >
      {choferes.isLoading && <Cargando />}
      {choferes.error && (
        <div className="p-4">
          <Aviso tono="no">{mensajeDeError(choferes.error)}</Aviso>
        </div>
      )}
      {choferes.data && !choferes.data.length && <Vacio>No hay choferes registrados.</Vacio>}
      {choferes.data && choferes.data.length > 0 && (
        <Table>
          <thead>
            <tr>
              <Th>Chofer</Th>
              <Th>Documento</Th>
              <Th>Nacionalidad</Th>
              <Th>Flota</Th>
              <Th>Licencia</Th>
              <Th>Vence</Th>
              <Th>Documentos</Th>
              <Th>Estado</Th>
              <Th className="sr-only">Acciones</Th>
            </tr>
          </thead>
          <tbody>
            {choferes.data.map((c) => (
              <tr key={c.id} className={c.activo ? undefined : "text-muted-foreground"}>
                <Td className="font-medium">{c.nombre}</Td>
                <Td>
                  <Mono>{c.documento}</Mono>
                </Td>
                <Td>{c.nacionalidad ?? <SinDato />}</Td>
                <Td>
                  <Flota flota={c.transportista} />
                </Td>
                <Td>
                  {c.licenciaCategoria ? `Tipo ${c.licenciaCategoria}` : <SinDato />}
                  {c.licenciaNumero && (
                    <div className="text-xs text-muted-foreground">
                      <Mono>{c.licenciaNumero}</Mono>
                    </div>
                  )}
                </Td>
                <Td>{c.licenciaVence ? fecha(c.licenciaVence) : <SinDato />}</Td>
                <Td>
                  <ResumenDocs resumen={c.documentos} />
                </Td>
                <Td>
                  <EstadoActivo activo={c.activo} motivo={c.motivoEstado} />
                </Td>
                <Td className="text-right whitespace-nowrap">
                  <BotonDocumentos titular={{ clase: "choferes", id: c.id, nombre: c.nombre }} editable={editable} />
                  {editable && (
                    <>
                      <Button size="sm" variant="ghost" onClick={() => setEdicion(c)}>
                        Editar
                      </Button>
                      <BotonEstado ruta={`/choferes/${c.id}/estado`} activo={c.activo} nombre={c.nombre} />
                    </>
                  )}
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      {edicion && <FormularioChofer chofer={edicion === "nuevo" ? null : edicion} alCerrar={() => setEdicion(null)} />}
    </Seccion>
  );
}

const EsquemaChofer = v.object({
  nombre: obligatorio(160),
  documento: obligatorio(20),
  nacionalidad: opcional(40),
  licenciaNumero: opcional(30),
  licenciaCategoria: v.string(),
  experienciaAnios: enteroOpcional,
  transportistaId: v.pipe(v.string(), v.minLength(1, "Elija el transportista")),
});
type DatosChofer = v.InferOutput<typeof EsquemaChofer>;

function FormularioChofer({ chofer, alCerrar }: { chofer: Chofer | null; alCerrar: () => void }) {
  const transportistas = useTransportistas();
  const licencias = useLicencias();
  const form = useForm<DatosChofer>({
    resolver: valibotResolver(EsquemaChofer),
    defaultValues: {
      nombre: chofer?.nombre ?? "",
      documento: chofer?.documento ?? "",
      nacionalidad: chofer?.nacionalidad ?? "",
      licenciaNumero: chofer?.licenciaNumero ?? "",
      licenciaCategoria: chofer?.licenciaCategoria ?? "",
      experienciaAnios: chofer?.experienciaAnios?.toString() ?? "",
      transportistaId: chofer?.transportistaId.toString() ?? "",
    },
  });
  const accion = useAccion((d: DatosChofer) => {
    const cuerpo = {
      nombre: d.nombre,
      documento: d.documento,
      nacionalidad: nulo(d.nacionalidad),
      licenciaNumero: nulo(d.licenciaNumero),
      licenciaCategoria: nulo(d.licenciaCategoria),
      experienciaAnios: entero(d.experienciaAnios),
      transportistaId: Number(d.transportistaId),
    };
    return chofer ? api.put(`/choferes/${chofer.id}`, cuerpo) : api.post("/choferes", cuerpo);
  }, alCerrar);
  const e = form.formState.errors;

  return (
    <DialogoFormulario
      abierto
      onOpenChange={(a) => !a && alCerrar()}
      titulo={chofer ? `Editar ${chofer.nombre}` : "Nuevo chofer"}
      descripcion="La vigencia de la licencia y la capacitación BASC se registran en Documentos."
      enviando={accion.enviando}
      error={accion.error}
      onSubmit={form.handleSubmit((d) => accion.ejecutar(d))}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo etiqueta="Nombre completo" error={e.nombre?.message} className="sm:col-span-2">
          <Input {...form.register("nombre")} aria-invalid={!!e.nombre} />
        </Campo>
        <Campo etiqueta="Cédula o pasaporte" error={e.documento?.message}>
          <Input className="font-mono" {...form.register("documento")} aria-invalid={!!e.documento} />
        </Campo>
        <Campo etiqueta="Nacionalidad" error={e.nacionalidad?.message}>
          <Input {...form.register("nacionalidad")} />
        </Campo>
        <Campo etiqueta="Número de licencia" error={e.licenciaNumero?.message}>
          <Input className="font-mono" {...form.register("licenciaNumero")} />
        </Campo>
        <Campo etiqueta="Categoría de licencia">
          <Select {...form.register("licenciaCategoria")}>
            <option value="">Sin dato</option>
            {licencias.data?.map((l) => (
              <option key={l} value={l}>
                Tipo {l}
              </option>
            ))}
          </Select>
        </Campo>
        <Campo etiqueta="Experiencia (años)" error={e.experienciaAnios?.message}>
          <Input inputMode="numeric" {...form.register("experienciaAnios")} aria-invalid={!!e.experienciaAnios} />
        </Campo>
        <Campo etiqueta="Flota" error={e.transportistaId?.message}>
          <Select {...form.register("transportistaId")} aria-invalid={!!e.transportistaId}>
            <option value="">Elija…</option>
            {transportistas.data
              ?.filter((t) => t.activo || t.id === chofer?.transportistaId)
              .map((t) => (
                <option key={t.id} value={t.id}>
                  {t.tipo === "PROPIO" ? `Propia · ${t.razonSocial}` : `Tercero · ${t.razonSocial}`}
                </option>
              ))}
          </Select>
        </Campo>
      </div>
    </DialogoFormulario>
  );
}

// ---------- Reglas de calificación ----------

function TablaReglas({ editable }: { editable: boolean }) {
  const reglas = useQuery({ queryKey: ["reglas-chofer"], queryFn: () => api.get<Regla[]>("/reglas-chofer") });
  const tipos = useTiposVehiculo();
  const clases = useClasesCarga();
  const tiposDoc = useTiposDocumento();
  const [edicion, setEdicion] = useState<Regla | "nueva" | null>(null);
  const nombreTipo = (id: number | null) =>
    id == null ? "Cualquiera" : (tipos.data?.find((t) => t.id === id)?.nombre ?? `#${id}`);
  const nombreClase = (c: string | null) =>
    c == null ? "Cualquiera" : (clases.data?.find((x) => x.codigo === c)?.nombre ?? c);
  const nombreDoc = (id: number) => tiposDoc.data?.find((t) => t.id === id)?.nombre ?? `#${id}`;

  return (
    <Seccion
      titulo="Requisitos del chofer por tipo de unidad y carga"
      descripcion="Gana la regla más específica. Un chofer con licencia inferior a la mínima queda No cumple"
      acciones={
        editable && (
          <Button size="sm" variant="outline" onClick={() => setEdicion("nueva")}>
            Agregar regla
          </Button>
        )
      }
    >
      {reglas.isLoading && <Cargando />}
      {reglas.data && !reglas.data.length && (
        <Vacio>No hay reglas: la verificación dejará a todos Por confirmar.</Vacio>
      )}
      {reglas.data && reglas.data.length > 0 && (
        <Table>
          <thead>
            <tr>
              <Th>Tipo de unidad</Th>
              <Th>Clase de carga</Th>
              <Th>Licencia mínima</Th>
              <Th>Experiencia mínima</Th>
              <Th>Documentos adicionales</Th>
              <Th>Auxiliar desde</Th>
              <Th>Estado</Th>
              {editable && <Th className="sr-only">Acciones</Th>}
            </tr>
          </thead>
          <tbody>
            {reglas.data.map((r) => (
              <tr key={r.id}>
                <Td>{nombreTipo(r.tipoVehiculoId)}</Td>
                <Td>{nombreClase(r.claseCarga)}</Td>
                <Td className="font-medium">Tipo {r.licenciaMinima}</Td>
                <Td>{r.experienciaMinimaAnios == null ? "No se exige" : `${r.experienciaMinimaAnios} años`}</Td>
                <Td>{r.documentosRequeridos.map(nombreDoc).join(", ") || "—"}</Td>
                <Td>{r.auxiliarDesdeHoras == null ? "—" : `${r.auxiliarDesdeHoras} h de tránsito`}</Td>
                <Td>
                  <EstadoActivo activo={r.activo} motivo={r.motivoEstado} />
                </Td>
                {editable && (
                  <Td className="text-right whitespace-nowrap">
                    <Button size="sm" variant="ghost" onClick={() => setEdicion(r)}>
                      Editar
                    </Button>
                    <BotonEstado ruta={`/reglas-chofer/${r.id}/estado`} activo={r.activo} nombre="la regla" />
                  </Td>
                )}
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      {edicion && <FormularioRegla regla={edicion === "nueva" ? null : edicion} alCerrar={() => setEdicion(null)} />}
    </Seccion>
  );
}

const EsquemaRegla = v.object({
  tipoVehiculoId: v.string(),
  claseCarga: v.string(),
  licenciaMinima: v.pipe(v.string(), v.minLength(1, "Elija la licencia mínima")),
  experienciaMinimaAnios: enteroOpcional,
  documentosRequeridos: v.array(v.string()),
  auxiliarDesdeHoras: enteroOpcional,
});
type DatosRegla = v.InferOutput<typeof EsquemaRegla>;

function FormularioRegla({ regla, alCerrar }: { regla: Regla | null; alCerrar: () => void }) {
  const tipos = useTiposVehiculo();
  const clases = useClasesCarga();
  const licencias = useLicencias();
  const tiposDoc = useTiposDocumento();
  const form = useForm<DatosRegla>({
    resolver: valibotResolver(EsquemaRegla),
    defaultValues: {
      tipoVehiculoId: regla?.tipoVehiculoId?.toString() ?? "",
      claseCarga: regla?.claseCarga ?? "",
      licenciaMinima: regla?.licenciaMinima ?? "E",
      experienciaMinimaAnios: regla?.experienciaMinimaAnios?.toString() ?? "",
      documentosRequeridos: regla?.documentosRequeridos.map(String) ?? [],
      auxiliarDesdeHoras: regla?.auxiliarDesdeHoras?.toString() ?? "",
    },
  });
  const accion = useAccion((d: DatosRegla) => {
    const cuerpo = {
      tipoVehiculoId: d.tipoVehiculoId ? Number(d.tipoVehiculoId) : null,
      claseCarga: d.claseCarga || null,
      licenciaMinima: d.licenciaMinima,
      experienciaMinimaAnios: entero(d.experienciaMinimaAnios),
      documentosRequeridos: d.documentosRequeridos.map(Number),
      auxiliarDesdeHoras: entero(d.auxiliarDesdeHoras),
    };
    return regla ? api.put(`/reglas-chofer/${regla.id}`, cuerpo) : api.post("/reglas-chofer", cuerpo);
  }, alCerrar);
  const e = form.formState.errors;
  const docsChofer = (tiposDoc.data ?? []).filter((t) => t.aplicaA === "CHOFER" && t.activo);

  return (
    <DialogoFormulario
      abierto
      onOpenChange={(a) => !a && alCerrar()}
      titulo={regla ? "Editar regla de calificación" : "Nueva regla de calificación"}
      descripcion="Deje «Cualquiera» para que la regla aplique a todos los tipos de unidad o clases de carga."
      enviando={accion.enviando}
      error={accion.error}
      onSubmit={form.handleSubmit((d) => accion.ejecutar(d))}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo etiqueta="Tipo de unidad">
          <Select {...form.register("tipoVehiculoId")}>
            <option value="">Cualquiera</option>
            {tipos.data?.map((t) => (
              <option key={t.id} value={t.id}>
                {t.nombre}
              </option>
            ))}
          </Select>
        </Campo>
        <Campo etiqueta="Clase de carga">
          <Select {...form.register("claseCarga")}>
            <option value="">Cualquiera</option>
            {clases.data?.map((c) => (
              <option key={c.codigo} value={c.codigo}>
                {c.nombre}
              </option>
            ))}
          </Select>
        </Campo>
        <Campo etiqueta="Licencia mínima" error={e.licenciaMinima?.message}>
          <Select {...form.register("licenciaMinima")}>
            {licencias.data?.map((l) => (
              <option key={l} value={l}>
                Tipo {l}
              </option>
            ))}
          </Select>
        </Campo>
        <Campo
          etiqueta="Experiencia mínima (años)"
          ayuda="Vacío = no se exige"
          error={e.experienciaMinimaAnios?.message}
        >
          <Input inputMode="numeric" {...form.register("experienciaMinimaAnios")} />
        </Campo>
        <Campo etiqueta="Auxiliar obligatorio desde (horas de tránsito)" error={e.auxiliarDesdeHoras?.message}>
          <Input inputMode="numeric" {...form.register("auxiliarDesdeHoras")} />
        </Campo>
      </div>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-[13px] font-medium text-muted-foreground">
          Documentos y capacitaciones adicionales (además de los obligatorios)
        </legend>
        <div className="grid gap-2 text-sm sm:grid-cols-2">
          {docsChofer.map((t) => (
            <label key={t.id} className="flex items-center gap-2">
              <input type="checkbox" value={String(t.id)} {...form.register("documentosRequeridos")} /> {t.nombre}
            </label>
          ))}
        </div>
      </fieldset>
    </DialogoFormulario>
  );
}
