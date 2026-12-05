import { valibotResolver } from "@hookform/resolvers/valibot";
import { BadgeCheckIcon, PencilIcon } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import * as v from "valibot";
import { api, mensajeDeError } from "@/api/cliente";
import { BotonIcono } from "@/components/BotonIcono";
import { Aviso, Campo, Cargando, Mono } from "@/components/comunes";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Table, Td, Th } from "@/components/ui/table";
import { conLetras, errorMotivo } from "@/lib/esquemas";
import { esIdentificacionTributaria } from "@/lib/validaciones";
import {
  BotonDocumentos,
  BotonEstado,
  Calificacion,
  DialogoFormulario,
  EstadoActivo,
  nulo,
  obligatorio,
  opcional,
  ResumenDocs,
  Seccion,
  SinDato,
  Subpestanas,
  TEXTO_CALIFICACION,
  useAccion,
  Vacio,
} from "./comun";
import { TablaTiposDocumento } from "./documentos";
import type { EstadoCalificacion, Transportista } from "./tipos";
import { useTransportistas } from "./vehiculos";

/** Transportistas propios y terceros con su calificación (R23): solo un tercero Aprobado es elegible. */
export function PestanaTransportistas({ editable }: { editable: boolean }) {
  const transportistas = useTransportistas();
  const [edicion, setEdicion] = useState<Transportista | "nuevo" | null>(null);
  const [calificando, setCalificando] = useState<Transportista | null>(null);

  return (
    <>
      <Subpestanas
        etiqueta="Transportistas"
        pestanas={[
          {
            id: "transportistas",
            etiqueta: "Transportistas",
            contenido: (
              <Seccion
                titulo="Transportistas"
                descripcion="La flota propia siempre califica. Las unidades y choferes de un tercero que no está Aprobado no son elegibles en la verificación"
                acciones={
                  editable && (
                    <Button size="sm" variant="outline" onClick={() => setEdicion("nuevo")}>
                      Agregar transportista
                    </Button>
                  )
                }
              >
                {transportistas.isLoading && <Cargando />}
                {transportistas.error && (
                  <div className="p-4">
                    <Aviso tono="no">{mensajeDeError(transportistas.error)}</Aviso>
                  </div>
                )}
                {transportistas.data && !transportistas.data.length && <Vacio>No hay transportistas.</Vacio>}
                {transportistas.data && transportistas.data.length > 0 && (
                  <Table>
                    <thead>
                      <tr>
                        <Th>Transportista</Th>
                        <Th>Flota</Th>
                        <Th>RUC</Th>
                        <Th>Permiso de operación</Th>
                        <Th>Póliza</Th>
                        <Th>Calificación</Th>
                        <Th>Documentos</Th>
                        <Th>Estado</Th>
                        <Th className="text-right">Acciones</Th>
                      </tr>
                    </thead>
                    <tbody>
                      {transportistas.data.map((t) => (
                        <tr key={t.id} className={t.activo ? undefined : "text-muted-foreground"}>
                          <Td className="min-w-40 font-medium">{t.razonSocial}</Td>
                          <Td>{t.tipo === "PROPIO" ? "Propia" : "Tercero"}</Td>
                          <Td>{t.ruc ? <Mono>{t.ruc}</Mono> : <SinDato />}</Td>
                          <Td>{t.permisoOperacion ?? <SinDato />}</Td>
                          <Td>{t.poliza ?? <SinDato />}</Td>
                          <Td>
                            {t.tipo === "PROPIO" ? (
                              <span className="text-muted-foreground">No aplica</span>
                            ) : (
                              <Calificacion estado={t.estado} />
                            )}
                          </Td>
                          <Td>{t.tipo === "PROPIO" ? "—" : <ResumenDocs resumen={t.documentos} />}</Td>
                          <Td>
                            <EstadoActivo activo={t.activo} motivo={t.motivoEstado} />
                          </Td>
                          <Td className="text-right whitespace-nowrap">
                            {t.tipo === "TERCERO" && (
                              <BotonDocumentos
                                titular={{ clase: "transportistas", id: t.id, nombre: t.razonSocial }}
                                editable={editable}
                              />
                            )}
                            {editable && (
                              <>
                                {t.tipo === "TERCERO" && (
                                  <BotonIcono
                                    icono={BadgeCheckIcon}
                                    etiqueta={`Calificar ${t.razonSocial}`}
                                    onClick={() => setCalificando(t)}
                                  />
                                )}
                                <BotonIcono
                                  icono={PencilIcon}
                                  etiqueta={`Editar ${t.razonSocial}`}
                                  onClick={() => setEdicion(t)}
                                />
                                <BotonEstado
                                  ruta={`/transportistas/${t.id}/estado`}
                                  activo={t.activo}
                                  nombre={t.razonSocial}
                                />
                              </>
                            )}
                          </Td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                )}
              </Seccion>
            ),
          },
          {
            id: "documentos",
            etiqueta: "Documentos requeridos",
            contenido: <TablaTiposDocumento aplicaA="TRANSPORTISTA" editable={editable} />,
          },
        ]}
      />

      {edicion && (
        <FormularioTransportista
          transportista={edicion === "nuevo" ? null : edicion}
          alCerrar={() => setEdicion(null)}
        />
      )}
      {calificando && <DialogoCalificacion transportista={calificando} alCerrar={() => setCalificando(null)} />}
    </>
  );
}

const Esquema = v.pipe(
  v.object({
    tipo: v.picklist(["PROPIO", "TERCERO"]),
    razonSocial: v.pipe(obligatorio(160), conLetras("La razón social debe contener letras")),
    ruc: v.pipe(
      opcional(20),
      v.check(
        (s) => s === "" || esIdentificacionTributaria(s),
        "Identificación inválida: use 5 a 20 letras, números o guiones; un RUC o cédula ecuatoriana debe ser válido",
      ),
    ),
    permisoOperacion: opcional(60),
    poliza: opcional(60),
  }),
  v.forward(
    v.partialCheck(
      [["tipo"], ["ruc"]],
      (d) => d.tipo === "PROPIO" || d.ruc.trim().length > 0,
      "El RUC del tercero es obligatorio",
    ),
    ["ruc"],
  ),
);
type Datos = v.InferOutput<typeof Esquema>;

function FormularioTransportista({
  transportista,
  alCerrar,
}: {
  transportista: Transportista | null;
  alCerrar: () => void;
}) {
  const form = useForm<Datos>({
    resolver: valibotResolver(Esquema),
    criteriaMode: "all",
    defaultValues: {
      tipo: transportista?.tipo ?? "TERCERO",
      razonSocial: transportista?.razonSocial ?? "",
      ruc: transportista?.ruc ?? "",
      permisoOperacion: transportista?.permisoOperacion ?? "",
      poliza: transportista?.poliza ?? "",
    },
  });
  const accion = useAccion((d: Datos) => {
    const cuerpo = {
      tipo: d.tipo,
      razonSocial: d.razonSocial,
      ruc: nulo(d.ruc),
      permisoOperacion: nulo(d.permisoOperacion),
      poliza: nulo(d.poliza),
    };
    return transportista ? api.put(`/transportistas/${transportista.id}`, cuerpo) : api.post("/transportistas", cuerpo);
  }, alCerrar);
  const e = form.formState.errors;

  return (
    <DialogoFormulario
      abierto
      onOpenChange={(a) => !a && alCerrar()}
      titulo={transportista ? `Editar ${transportista.razonSocial}` : "Nuevo transportista"}
      descripcion={transportista ? undefined : "Un tercero nuevo entra En calificación y no se asigna hasta aprobarlo."}
      enviando={accion.enviando}
      error={accion.error}
      onSubmit={form.handleSubmit((d) => accion.ejecutar(d))}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo etiqueta="Flota">
          <Select {...form.register("tipo")} disabled={transportista != null}>
            <option value="TERCERO">Tercero</option>
            <option value="PROPIO">Propia</option>
          </Select>
        </Campo>
        <Campo etiqueta="RUC" error={e.ruc?.message}>
          <Input className="font-mono" {...form.register("ruc")} aria-invalid={!!e.ruc} />
        </Campo>
        <Campo etiqueta="Razón social" error={e.razonSocial?.message} className="sm:col-span-2">
          <Input {...form.register("razonSocial")} aria-invalid={!!e.razonSocial} />
        </Campo>
        <Campo etiqueta="Permiso de operación" error={e.permisoOperacion?.message}>
          <Input {...form.register("permisoOperacion")} />
        </Campo>
        <Campo etiqueta="Póliza" error={e.poliza?.message}>
          <Input {...form.register("poliza")} />
        </Campo>
      </div>
    </DialogoFormulario>
  );
}

function DialogoCalificacion({ transportista, alCerrar }: { transportista: Transportista; alCerrar: () => void }) {
  const [estado, setEstado] = useState<EstadoCalificacion>(transportista.estado);
  const [motivo, setMotivo] = useState("");
  const accion = useAccion(
    () => api.post(`/transportistas/${transportista.id}/calificacion`, { estado, motivo: motivo.trim() }),
    alCerrar,
  );
  return (
    <DialogoFormulario
      abierto
      onOpenChange={(a) => !a && alCerrar()}
      titulo={`Calificar a ${transportista.razonSocial}`}
      descripcion="Solo un tercero Aprobado aparece elegible en la verificación de transportista."
      enviando={accion.enviando}
      error={accion.error}
      textoGuardar="Guardar calificación"
      onSubmit={(ev) => {
        ev.preventDefault();
        if (!errorMotivo(motivo)) accion.ejecutar(undefined);
      }}
    >
      <Campo etiqueta="Estado" className="max-w-xs">
        <Select value={estado} onChange={(ev) => setEstado(ev.target.value as EstadoCalificacion)}>
          {(Object.keys(TEXTO_CALIFICACION) as EstadoCalificacion[]).map((k) => (
            <option key={k} value={k}>
              {TEXTO_CALIFICACION[k]}
            </option>
          ))}
        </Select>
      </Campo>
      <Campo etiqueta="Motivo" error={errorMotivo(motivo)}>
        <Textarea value={motivo} onChange={(ev) => setMotivo(ev.target.value)} />
      </Campo>
    </DialogoFormulario>
  );
}
