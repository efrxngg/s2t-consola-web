import { valibotResolver } from "@hookform/resolvers/valibot";
import { useQuery } from "@tanstack/react-query";
import { PencilIcon } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import * as v from "valibot";
import { api, mensajeDeError } from "@/api/cliente";
import { clasesParaElegir } from "@/api/tipos";
import { BotonIcono } from "@/components/BotonIcono";
import { Aviso, Campo, Cargando, Mono } from "@/components/comunes";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Table, Td, Th } from "@/components/ui/table";
import { correoOpcional, fechaOpcional, rango } from "@/lib/esquemas";
import { fecha, hoyEcuador } from "@/lib/formato";
import { edadEn, esCedulaEcuatoriana, esNombrePersona, esTelefono } from "@/lib/validaciones";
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
  Subpestanas,
  useAccion,
  useValorAlCargarOpciones,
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
    <Subpestanas
      etiqueta="Choferes"
      pestanas={[
        { id: "choferes", etiqueta: "Choferes", contenido: <TablaChoferes editable={editable} /> },
        { id: "reglas", etiqueta: "Reglas de calificación", contenido: <TablaReglas editable={editable} /> },
        {
          id: "documentos",
          etiqueta: "Documentos requeridos",
          contenido: <TablaTiposDocumento aplicaA="CHOFER" editable={editable} />,
        },
      ]}
    />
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
              <Th>Teléfono</Th>
              <Th>Flota</Th>
              <Th>Licencia</Th>
              <Th>Vence</Th>
              <Th>Documentos</Th>
              <Th>Estado</Th>
              <Th className="text-right">Acciones</Th>
            </tr>
          </thead>
          <tbody>
            {choferes.data.map((c) => (
              <tr key={c.id} className={c.activo ? undefined : "text-muted-foreground"}>
                <Td className="min-w-40 font-medium">{c.nombre}</Td>
                <Td>
                  <Mono>{c.documento}</Mono>
                  {c.tipoDocumento !== "CEDULA" && (
                    <div className="text-xs text-muted-foreground">{TIPOS_DOCUMENTO[c.tipoDocumento]}</div>
                  )}
                </Td>
                <Td>{c.nacionalidad ?? <SinDato />}</Td>
                <Td>{c.telefono ?? <SinDato />}</Td>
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
                      <BotonIcono icono={PencilIcon} etiqueta={`Editar ${c.nombre}`} onClick={() => setEdicion(c)} />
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

const CATEGORIAS_LICENCIA = ["C", "C1", "D", "D1", "E", "E1"];

const documentoValido = (tipo: string, documento: string) =>
  tipo === "CEDULA"
    ? esCedulaEcuatoriana(documento)
    : tipo === "PASAPORTE"
      ? /^[A-Za-z0-9]{5,20}$/.test(documento)
      : /^[A-Za-z0-9-]{3,20}$/.test(documento);

const MENSAJE_DOCUMENTO = {
  CEDULA: "Cédula ecuatoriana inválida",
  PASAPORTE: "Pasaporte inválido: 5 a 20 letras o números",
  OTRO: "Documento inválido: 3 a 20 letras, números o guiones",
} as const;

const EsquemaChoferBase = v.object({
  nombre: v.pipe(obligatorio(160), v.check(esNombrePersona, "Ingrese un nombre válido, sin números")),
  tipoDocumento: v.picklist(["CEDULA", "PASAPORTE", "OTRO"]),
  documento: obligatorio(20),
  nacionalidad: opcional(40),
  fechaNacimiento: fechaOpcional,
  direccion: opcional(200),
  telefono: v.pipe(
    opcional(30),
    v.check((s) => s === "" || esTelefono(s), "Teléfono inválido: 7 a 15 dígitos"),
  ),
  correo: correoOpcional,
  licenciaNumero: opcional(30),
  licenciaCategoria: v.pipe(
    v.string(),
    v.check((s) => s === "" || CATEGORIAS_LICENCIA.includes(s), "Categoría de licencia inválida"),
  ),
  licenciaPais: opcional(40),
  experienciaAnios: v.pipe(enteroOpcional, rango({ min: 0, max: 60, entero: true }, "La experiencia")),
  transportistaId: v.pipe(v.string(), v.minLength(1, "Elija el transportista")),
});
const EsquemaChofer = v.pipe(
  EsquemaChoferBase,
  v.forward(
    v.partialCheck(
      [["tipoDocumento"], ["documento"]],
      (d) => documentoValido(d.tipoDocumento, d.documento),
      (i) => MENSAJE_DOCUMENTO[i.input.tipoDocumento],
    ),
    ["documento"],
  ),
  v.forward(
    v.partialCheck(
      [["fechaNacimiento"]],
      (d) => d.fechaNacimiento === "" || d.fechaNacimiento < hoyEcuador(),
      "La fecha de nacimiento debe estar en el pasado",
    ),
    ["fechaNacimiento"],
  ),
  v.forward(
    v.partialCheck(
      [["fechaNacimiento"]],
      (d) => {
        if (d.fechaNacimiento === "" || d.fechaNacimiento >= hoyEcuador()) return true;
        const edad = edadEn(d.fechaNacimiento, hoyEcuador());
        return edad >= 18 && edad <= 80;
      },
      "El chofer debe tener entre 18 y 80 años",
    ),
    ["fechaNacimiento"],
  ),
  v.forward(
    v.partialCheck(
      [["experienciaAnios"], ["fechaNacimiento"]],
      (d) => {
        if (d.experienciaAnios === "" || d.fechaNacimiento === "" || d.fechaNacimiento >= hoyEcuador()) return true;
        return Number(d.experienciaAnios) <= edadEn(d.fechaNacimiento, hoyEcuador()) - 18;
      },
      "La experiencia no puede superar los años cumplidos desde los 18",
    ),
    ["experienciaAnios"],
  ),
);
type DatosChofer = v.InferOutput<typeof EsquemaChofer>;

const TIPOS_DOCUMENTO = { CEDULA: "Cédula", PASAPORTE: "Pasaporte", OTRO: "Otro" } as const;

/** Registro del conductor según el formato 5: datos personales y licencia (R28). */
function FormularioChofer({ chofer, alCerrar }: { chofer: Chofer | null; alCerrar: () => void }) {
  const transportistas = useTransportistas();
  const licencias = useLicencias();
  const form = useForm<DatosChofer>({
    resolver: valibotResolver(EsquemaChofer),
    criteriaMode: "all",
    defaultValues: {
      nombre: chofer?.nombre ?? "",
      tipoDocumento: chofer?.tipoDocumento ?? "CEDULA",
      documento: chofer?.documento ?? "",
      nacionalidad: chofer?.nacionalidad ?? "",
      fechaNacimiento: chofer?.fechaNacimiento ?? "",
      direccion: chofer?.direccion ?? "",
      telefono: chofer?.telefono ?? "",
      correo: chofer?.correo ?? "",
      licenciaNumero: chofer?.licenciaNumero ?? "",
      licenciaCategoria: chofer?.licenciaCategoria ?? "",
      licenciaPais: chofer?.licenciaPais ?? "",
      experienciaAnios: chofer?.experienciaAnios?.toString() ?? "",
      transportistaId: chofer?.transportistaId.toString() ?? "",
    },
  });
  useValorAlCargarOpciones(
    () => form.setValue("transportistaId", chofer?.transportistaId.toString() ?? ""),
    !!transportistas.data,
  );
  const accion = useAccion((d: DatosChofer) => {
    const cuerpo = {
      nombre: d.nombre,
      tipoDocumento: d.tipoDocumento,
      documento: d.documento,
      nacionalidad: nulo(d.nacionalidad),
      fechaNacimiento: d.fechaNacimiento || null,
      direccion: nulo(d.direccion),
      telefono: nulo(d.telefono),
      correo: nulo(d.correo),
      licenciaNumero: nulo(d.licenciaNumero),
      licenciaCategoria: nulo(d.licenciaCategoria),
      licenciaPais: nulo(d.licenciaPais),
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
      descripcion="Sirve igual para el conductor principal y el auxiliar. La vigencia de la licencia y la capacitación BASC se registran en Documentos."
      enviando={accion.enviando}
      error={accion.error}
      onSubmit={form.handleSubmit((d) => accion.ejecutar(d))}
    >
      <fieldset className="flex flex-col gap-3">
        <legend className="mb-2 text-sm font-semibold">Datos del conductor</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo etiqueta="Nombres completos" error={e.nombre?.message} className="sm:col-span-2">
            <Input {...form.register("nombre")} aria-invalid={!!e.nombre} />
          </Campo>
          <Campo etiqueta="Tipo de documento">
            <Select {...form.register("tipoDocumento")}>
              {Object.entries(TIPOS_DOCUMENTO).map(([valor, texto]) => (
                <option key={valor} value={valor}>
                  {texto}
                </option>
              ))}
            </Select>
          </Campo>
          <Campo etiqueta="Número de documento" error={e.documento?.message}>
            <Input className="font-mono" maxLength={20} {...form.register("documento")} aria-invalid={!!e.documento} />
          </Campo>
          <Campo etiqueta="Nacionalidad" error={e.nacionalidad?.message}>
            <Input {...form.register("nacionalidad")} />
          </Campo>
          <Campo etiqueta="Fecha de nacimiento" error={e.fechaNacimiento?.message}>
            <Input
              type="date"
              max={hoyEcuador()}
              {...form.register("fechaNacimiento")}
              aria-invalid={!!e.fechaNacimiento}
            />
          </Campo>
          <Campo etiqueta="Dirección" error={e.direccion?.message} className="sm:col-span-2">
            <Input {...form.register("direccion")} />
          </Campo>
          <Campo etiqueta="Teléfono" error={e.telefono?.message}>
            <Input type="tel" {...form.register("telefono")} aria-invalid={!!e.telefono} />
          </Campo>
          <Campo etiqueta="Correo electrónico" error={e.correo?.message}>
            <Input type="email" {...form.register("correo")} aria-invalid={!!e.correo} />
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
          <Campo etiqueta="Experiencia (años)" error={e.experienciaAnios?.message}>
            <Input inputMode="numeric" {...form.register("experienciaAnios")} aria-invalid={!!e.experienciaAnios} />
          </Campo>
        </div>
      </fieldset>
      <fieldset className="flex flex-col gap-3">
        <legend className="mb-2 text-sm font-semibold">Licencia</legend>
        <div className="grid gap-4 sm:grid-cols-3">
          <Campo etiqueta="Número de licencia" error={e.licenciaNumero?.message}>
            <Input className="font-mono" {...form.register("licenciaNumero")} />
          </Campo>
          <Campo etiqueta="Categoría">
            <Select {...form.register("licenciaCategoria")}>
              <option value="">Sin dato</option>
              {licencias.data?.map((l) => (
                <option key={l} value={l}>
                  Tipo {l}
                </option>
              ))}
            </Select>
          </Campo>
          <Campo etiqueta="País emisor" error={e.licenciaPais?.message}>
            <Input {...form.register("licenciaPais")} />
          </Campo>
        </div>
        <p className="text-xs text-muted-foreground">
          El vencimiento se registra en Documentos · Licencia profesional.
        </p>
      </fieldset>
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
              {editable && <Th className="text-right">Acciones</Th>}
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
                    <BotonIcono
                      icono={PencilIcon}
                      etiqueta={`Editar regla ${nombreTipo(r.tipoVehiculoId)} · ${nombreClase(r.claseCarga)}`}
                      onClick={() => setEdicion(r)}
                    />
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
  experienciaMinimaAnios: v.pipe(enteroOpcional, rango({ min: 0, max: 60, entero: true }, "La experiencia")),
  documentosRequeridos: v.array(v.string()),
  auxiliarDesdeHoras: v.pipe(enteroOpcional, rango({ min: 1, max: 168, entero: true }, "Las horas")),
});
type DatosRegla = v.InferOutput<typeof EsquemaRegla>;

function FormularioRegla({ regla, alCerrar }: { regla: Regla | null; alCerrar: () => void }) {
  const tipos = useTiposVehiculo();
  const clases = useClasesCarga();
  const licencias = useLicencias();
  const tiposDoc = useTiposDocumento();
  const form = useForm<DatosRegla>({
    resolver: valibotResolver(EsquemaRegla),
    criteriaMode: "all",
    defaultValues: {
      tipoVehiculoId: regla?.tipoVehiculoId?.toString() ?? "",
      claseCarga: regla?.claseCarga ?? "",
      licenciaMinima: regla?.licenciaMinima ?? "E",
      experienciaMinimaAnios: regla?.experienciaMinimaAnios?.toString() ?? "",
      documentosRequeridos: regla?.documentosRequeridos.map(String) ?? [],
      auxiliarDesdeHoras: regla?.auxiliarDesdeHoras?.toString() ?? "",
    },
  });
  useValorAlCargarOpciones(
    () => {
      form.setValue("tipoVehiculoId", regla?.tipoVehiculoId?.toString() ?? "");
      form.setValue("claseCarga", regla?.claseCarga ?? "");
      form.setValue("licenciaMinima", regla?.licenciaMinima ?? "E");
    },
    !!(tipos.data && clases.data && licencias.data),
  );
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
            {clasesParaElegir(clases.data, [regla?.claseCarga]).map((c) => (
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
